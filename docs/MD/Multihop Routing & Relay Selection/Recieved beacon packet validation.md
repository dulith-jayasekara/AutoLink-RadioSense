# Received Beacon Packet Validation

**Project:** AutoLink RadioSense  
**Subsystem:** Beacon Management — Multihop Routing & Relay  
**Document status:** Updated technical specification and implementation review  
**Scope:** All 32 Beacon Validation WBS tasks

## 1. Introduction and objectives

Received beacon validation ensures that information obtained through LoRa is suitable for neighbour discovery, link quality estimation and geographic relay selection. A correctly received radio packet does not necessarily contain valid or current mobility information.

The objectives are to reject malformed packets and invalid identities, prevent duplicate or out-of-order updates, validate GPS fields and measurement timestamps, determine measurement usability, and retain useful communication information when optional GPS data is unavailable. Existing GPS and Time Management algorithms are reused without changing their implementations. The serialized beacon remains 25 bytes.

### Implementation status

This specification is based on the supplied original validation document and the latest inspected Beacon.h and Beacon.cpp (807 lines). Packet structure checks, self-node detection, sequence validation, GPS range checks, timestamp checks, age calculation and expiration handling are present in that source. General MAC format validation and explicit freshness metadata retention are proposed enhancements requested in the subsequent Copilot prompt; their implementation has not yet been inspected. Integration, hardware testing and threshold optimization remain subject to verification. Numerical threshold values not supplied in the source are intentionally not invented.

## 2. Beacon packet structure

| Field | Type | Bytes | Representation |
|---|---|---:|---|
| Packet type | uint8_t | 1 | 0x01 |
| Node ID | uint8_t[6] | 6 | Wi-Fi MAC address |
| Sequence number | uint16_t | 2 | 0–65535 |
| Latitude | int32_t | 4 | Degrees × 10^7 |
| Longitude | int32_t | 4 | Degrees × 10^7 |
| Speed | uint16_t | 2 | Centimetres per second |
| Heading | uint16_t | 2 | Whole degrees, 0–359 |
| Timestamp | uint32_t | 4 | Original GPS fix time, Unix seconds |
| **Total** | | **25** | Explicit little-endian serialization |

Compiler padding is excluded. RSSI, SNR and evaluated freshness metadata are receiver-side information, not transmitted fields.

## 3. Packet-level validation

### 3.1 Packet length (BV-01)

`LoRa.parsePacket()` returns the received payload length. Zero means no packet is available. Any nonzero length other than `BEACON_PACKET_SIZE` (25) is rejected and remaining bytes are drained. This prevents decoding incompatible payload lengths.

### 3.2 Packet completeness (BV-02)

Before reading each expected byte, `receiveBeacon()` checks `LoRa.available()`. If a byte is missing, reject the packet without updating neighbour state. Only a complete payload is deserialized.

### 3.3 Packet type (BV-03)

After deserialization, require `packet.packetType == BEACON_PACKET_TYPE`. A correctly sized packet may belong to another protocol message. Reject mismatched types. These checks are not cryptographic integrity checks; radio CRC configuration is a separate concern.

## 4. Node ID validation (BV-04, BV-05)

The six-byte Wi-Fi MAC address identifies a transmitting node. The receiver must reject invalid individual-node identifiers before looking up neighbour history.

| Address category | Example | Decision |
|---|---|---|
| All-zero | 00:00:00:00:00:00 | Reject |
| Broadcast | FF:FF:FF:FF:FF:FF | Reject |
| Multicast | 01:00:5E:00:00:01 | Reject |
| Locally administered unicast | 02:12:34:56:78:90 | Accept if not self |
| Other unicast | 24:6F:28:12:34:56 | Accept if not self |
| Own Wi-Fi MAC | Local node address | Reject |

The least significant bit of the first octet is the Individual/Group bit. A set bit indicates a group address, including broadcast. The second least significant bit indicates local administration and must not by itself cause rejection.

Illustrative proposed format check:

```cpp
bool allZero = true;
for (size_t i = 0; i < BEACON_MAC_SIZE; ++i)
    allZero = allZero && (nodeID[i] == 0);
bool groupAddress = (nodeID[0] & 0x01u) != 0;
// Broadcast is also covered by groupAddress.
if (allZero || groupAddress) return false;
```

Self-node detection already exists using `WiFi.macAddress()` and `memcmp()`. General format checks were absent from the inspected source. A failed identity check must reject the entire beacon and must not modify neighbour entries, last-seen time or reception statistics. Valid format does not establish authenticity or uniqueness against spoofing.

## 5. Sequence validation (BV-06–BV-08)

The receiver retrieves the last accepted sequence and GPS timestamp through `getNeighbourValidationHistory()`. For a known neighbour, calculate:

```cpp
uint16_t difference = static_cast<uint16_t>(receivedSequence - previousSequence);
```

| Difference | Interpretation | Action |
|---|---|---|
| 0 | Duplicate | Reject |
| 1–32767 | Forward progression | Accept |
| 32768–65535 | Ambiguous or older | Reject |

A new neighbour establishes its initial sequence baseline. For accepted forward progression, estimated missing packets equal `difference - 1`.

| Previous | Received | Difference | Decision |
|---:|---:|---:|---|
| 100 | 101 | 1 | Accept |
| 100 | 105 | 5 | Accept; four estimated missing |
| 100 | 100 | 0 | Reject |
| 100 | 99 | 65535 | Reject |
| 65535 | 0 | 1 | Accept rollover |
| 65534 | 1 | 3 | Accept rollover |
| 0 | 32768 | 32768 | Reject ambiguous |

The modular rule assumes forward gaps smaller than half the sequence space. A restarted transmitter may reset its sequence and be rejected until its neighbour entry expires or sequence progression becomes acceptable. Restart recovery is outside the current scope. PDR calculation remains a neighbour-management responsibility; rejected packets must not alter its counters.

## 6. GPS sentinel and field validation (BV-09–BV-14)

Reserved unavailable markers are checked before decoding or evaluating a measurement. They allow communication to continue without valid GPS data.

| Constant | Meaning |
|---|---|
| GPS_LATITUDE_UNAVAILABLE | Latitude unavailable |
| GPS_LONGITUDE_UNAVAILABLE | Longitude unavailable |
| GPS_SPEED_UNAVAILABLE | Speed unavailable |
| GPS_HEADING_UNAVAILABLE | Heading unavailable |
| GPS_TIMESTAMP_UNAVAILABLE | Fix timestamp unavailable |

Exact numeric sentinel definitions must be confirmed from the existing headers. Zero latitude, longitude, speed and heading are legitimate values; zero timestamp is rejected under the existing date policy.

### 6.1 Latitude, longitude and position

Decode each coordinate by dividing by 10,000,000.0. Latitude must be within −90 to +90 degrees; longitude within −180 to +180 degrees. Reuse `GPS_ValidatePosition()`, which calls the existing latitude and longitude validators. If either coordinate is unavailable or invalid, invalidate both. A position requires a complete coordinate pair. Range validation cannot establish actual location accuracy because accuracy is not transmitted.

### 6.2 Speed

Decode speed in m/s as encoded speed / 100.0. Check the sentinel first. Reuse `GPS_ValidateSpeed(double&, bool&)`. The inspected receiver retains valid speed, invalidates failed validation and clamps excessive speed to the existing configured maximum. When clamped, it converts back to cm/s by truncation to remain at or below that maximum. This replaces the undecided speed policy in the original document. Zero speed is valid. Verify rounding at the configured maximum and ensure the encoded result cannot collide with the unavailable sentinel.

### 6.3 Heading

The packet uses whole degrees, not tenths. Reuse `GPS_ValidateHeading()` after checking the sentinel. Valid encoded headings are 0–359 inclusive; 360 and higher non-sentinel values are invalid. Zero represents north. Invalid heading is replaced by `GPS_HEADING_UNAVAILABLE` without rejecting the entire beacon.

## 7. GPS timestamp validation (BV-15–BV-18)

### 7.1 Timestamp meaning and range

The transmitted timestamp is `snapshot.fixTimestampMilliseconds / 1000ULL`. It is the original GPS fix time, not beacon generation or transmission time. A new beacon can contain an old GPS fix.

Reject zero and the unavailable timestamp sentinel as GPS timestamps. Widen before conversion:

```cpp
uint64_t fixMs = static_cast<uint64_t>(packet.timestamp) * 1000ULL;
```

Reuse `GPS_ValidateFixTimestamp()`, which calls `Time_IsTimestampReasonable()` and checks the reserved timestamp boundary. The previously supplied Time Manager supports 2020-01-01 through 2100-01-01 UTC. Invalid timestamps invalidate all associated GPS fields while retaining the accepted communication packet.

### 7.2 Local clock verification

Use `Time_IsSynchronized()` and `Time_GetCurrentTimestampMilliseconds()`. Both must succeed before absolute age can be evaluated. If either fails, retain otherwise valid fields under the current policy but mark freshness unverified in the proposed metadata. Do not infer that the data is fresh or expired. Never synchronize the local clock from a received beacon.

### 7.3 Future timestamp tolerance and age calculation

Let C be current local Unix time in milliseconds, F the decoded remote fix time, U `GPS_TIMESTAMP_AGE_UNCERTAINTY_MS`, and L `GPS_FUTURE_TIMESTAMP_TOLERANCE_MS`.

The inspected implementation uses:

- If F ≤ C: age = C − F + U.
- If F > C and F − C ≤ L: age = F − C + U.
- If F > C and F − C > L: invalidate all GPS fields and retain link data.

The second branch is the existing conservative age policy, not a physical measurement of elapsed time. Branching before subtraction avoids unsigned underflow. The tolerance boundary is inclusive. Whole-second truncation can overestimate the nominal age by almost one second; clock offsets introduce further uncertainty. The additional compensation U is the configured policy, not an exact correction for truncation.

Example: a fix encoded as 10:00:00 and received at 10:00:04.100 has nominal age 4100 ms, before adding U. The exact original fix time within that second is unknown. Exact values of L and U require configuration inspection.

## 8. GPS freshness and expiration fundamentals

GPS freshness measures the usability of mobility information according to its age, not the time since a beacon arrived. A vehicle travelling at 60 km/h covers approximately 83.3 m in five seconds and 166.7 m in ten seconds, assuming constant speed and direction. An old position can therefore mislead geographic routing even when radio connectivity remains excellent.

Reuse `GPS_DetermineFreshnessState(available, ageMs, freshThresholdMs, expireThresholdMs)`.

| State | Condition | Required action |
|---|---|---|
| GPS_UNAVAILABLE | No valid measurement | Maintain sentinel |
| GPS_EXPIRED | Age ≥ expiration threshold | Invalidate field |
| GPS_STALE | Freshness threshold ≤ age < expiration threshold | Retain; identify as stale |
| GPS_FRESH | Age < freshness threshold | Retain; identify as fresh |
| Unverified | Valid field but age unknown | Retain under existing policy; do not claim freshness |

Expiration is evaluated before freshness. Thresholds must be ordered consistently. Unverified is a logical condition, not an existing Core enumeration member.

Illustration only: with a freshness threshold of 3 s and expiration threshold of 10 s, age 2 s is fresh, 3 s is stale, and 10 s is expired. These are not asserted to be the configured values.

## 9. Position freshness and expiration (BV-19, BV-20)

Position thresholds depend on the remote vehicle's validated speed, not the receiver's speed. The existing functions are `GPS_CalculatePositionFreshnessThresholdMs()` and `GPS_CalculatePositionExpirationThresholdMs()`.

For moving vehicles, the underlying model is:

```
T_fresh_ms  = clamp(1000 × D_fresh / v, T_fresh_min, T_fresh_max)
T_expire_ms = clamp(1000 × D_expire / v, T_expire_min, T_expire_max)
```

D is the configured displacement threshold in metres; v is speed in m/s. The Core functions implement the exact rounding and boundary rules. Stationary vehicles use maximum time thresholds. When speed is unavailable, the inspected receiver explicitly uses `GPS_POSITION_FALLBACK_SPEED_MPS`; it does not treat the speed sentinel as a numeric speed or assume zero.

Illustrative displacement thresholds of 25 m and 100 m, before applying time bounds:

| Speed | Freshness time | Expiration time |
|---:|---:|---:|
| 20 km/h | 4.5 s | 18 s |
| 60 km/h | 1.5 s | 6 s |
| 100 km/h | 0.9 s | 3.6 s |

These are examples, not configured parameters. The model estimates displacement under constant speed; acceleration, turns and GPS errors can invalidate that approximation.

The inspected code calculates position freshness and expiration thresholds but only acts on `GPS_EXPIRED`. Both coordinates are invalidated on expiration. Explicit retention of fresh versus stale status is proposed. The current order uses range-validated speed for position thresholds before evaluating speed expiration; changing that dependency would be a separate policy decision.

## 10. Speed freshness and expiration (BV-21)

Speed may become outdated during acceleration or braking even if position remains usable. Use the existing `GPS_SPEED_FRESH_MS`, `GPS_SPEED_EXPIRE_MS` and `GPS_ZERO_SPEED_EXPIRE_MS` constants. The inspected code selects the special expiration threshold when decoded validated speed equals `GPS_MIN_SPEED_MPS` (verify that this constant is zero in the actual header). Otherwise it uses the normal expiration threshold.

Evaluate age using `GPS_DetermineFreshnessState()`. Retain fresh and stale values; invalidate expired speed using `GPS_SPEED_UNAVAILABLE`. Preserve zero as a legitimate measurement. Explicit state retention is proposed; expiration is already implemented.

## 11. Heading freshness and expiration (BV-22)

Heading may change quickly at junctions and during turns. A previously northbound vehicle may now be eastbound, affecting directional relevance. Use `GPS_HEADING_FRESH_MS` and `GPS_HEADING_EXPIRE_MS` with the existing freshness function. Retain fresh and stale heading; invalidate expired heading using `GPS_HEADING_UNAVAILABLE`. Explicit state retention is proposed; expiration is already implemented.

Position, speed and heading are evaluated separately because their usability thresholds differ. The common fix timestamp does not prove that all three measurements were independently acquired at that exact time; snapshot semantics require confirmation in GPS Manager.

## 12. Receiver-side freshness metadata (proposed)

The current implementation discards the distinction between fresh and stale after evaluating expiration. Retaining the state allows routing to distinguish recent measurements from older but usable ones without adding bytes to the radio packet.

Illustrative interface:

```cpp
struct BeaconGPSFreshnessInfo {
    GPS_FreshnessState positionState;
    GPS_FreshnessState speedState;
    GPS_FreshnessState headingState;
    bool measurementAgeAvailable;
};
```

Initialize all outputs on every validation attempt. For a valid field with unknown age, the age flag must be false and consumers must not interpret any placeholder enum as confirmed freshness. A sentinel field is unavailable regardless of clock availability. Preserve expired status when a field is explicitly invalidated due to age, rather than losing the reason for invalidation. The final representation may use equivalent existing interfaces; the above structure is not verified as implemented.

A common age flag is sufficient for evaluating one incoming fix, but stored metadata must remain consistent with the actual retained fields when updates are merged or preserved. A freshness result describes the time of evaluation, not a permanent property of a stored measurement.

## 13. GPS measurement ordering and update decisions (BV-23)

The inspected `BeaconGPSUpdate` enumeration separates validation decisions from applying them to neighbour state.

| Decision | Trigger | Required storage behaviour |
|---|---|---|
| Replace | Newer valid timestamp or initial valid fix | Apply validated fields and associated metadata |
| MergeUnavailable | Equal timestamp | Allow invalidation, do not restore previously invalidated fields or reset measurement age |
| Preserve | Older timestamp | Keep stored fields and metadata; ignore incoming GPS fields |
| Invalidate | Missing, zero, invalid or excessively future timestamp when evaluated | Invalidate associated GPS fields and metadata |

The inspected code checks timestamp range before ordering, and returns early for an older valid-range timestamp before field and age checks. Therefore `Preserve` must prevent consumption of the unvalidated incoming GPS fields. Same-second distinct fixes cannot be distinguished with the current format. Repeated packets must not refresh the original fix time. Freshness metadata for equal timestamps should describe the retained measurement and must not incorrectly restore expired information. Actual application of these decisions requires inspection of Neighbour Management and the caller.

## 14. Invalid GPS handling and partial acceptance (BV-24–BV-26)

| Failure | Entire beacon rejected? | GPS action |
|---|---|---|
| Wrong size, incomplete payload, wrong type | Yes | No neighbour update |
| Invalid Node ID or self ID | Yes | No neighbour update |
| Duplicate or out-of-order sequence | Yes | No neighbour update |
| Invalid coordinate pair | No | Invalidate both coordinates |
| Invalid speed | No | Invalidate speed; excessive valid speed follows clamping policy |
| Invalid heading | No | Invalidate heading |
| Invalid/missing timestamp | No | Invalidate all GPS fields |
| Excessively future timestamp, when checked | No | Invalidate all GPS fields |
| Expired individual field | No | Invalidate affected field or coordinate pair |
| Unsynchronized clock | No | Retain otherwise valid data; age unverified |
| Older valid-range fix | No | Preserve existing GPS state |

A structurally accepted beacon may still provide Node ID, sequence, RSSI, SNR and link statistics. Rejected packets must not change neighbour state. General Node ID rejection is a proposed addition; the remaining listed rejection and invalidation decisions are present in the inspected Beacon source, subject to integration verification.

## 15. Existing function reuse (BV-27, BV-28)

| Function | Responsibility |
|---|---|
| GPS_ValidatePosition | Validate coordinate pair |
| GPS_ValidateLatitude / GPS_ValidateLongitude | Coordinate range checks through position validator |
| GPS_ValidateSpeed | Validate and clamp speed |
| GPS_ValidateHeading | Validate heading range |
| GPS_ValidateFixTimestamp | Validate fix time and sentinel boundary |
| Time_IsTimestampReasonable | Supported date range through GPS validator |
| Time_IsSynchronized | Verify clock availability |
| Time_GetCurrentTimestampMilliseconds | Obtain current time |
| GPS_CalculatePositionFreshnessThresholdMs | Adaptive freshness threshold |
| GPS_CalculatePositionExpirationThresholdMs | Adaptive expiration threshold |
| GPS_DetermineFreshnessState | Classify measurement age |

No duplicate Core algorithms or new thresholds are required. Core source changes are not authorized by this specification.

## 16. Complete validation pipeline and integration (BV-29, BV-30)

1. Receive LoRa packet; validate length and completeness.
2. Deserialize; validate packet type; obtain RSSI and SNR.
3. Validate Node ID (format checks proposed) and reject self-node.
4. Retrieve neighbour history; validate sequence progression.
5. Validate GPS timestamp sentinel and supported range; invalidate GPS and accept link data if invalid.
6. Compare GPS timestamp with history; preserve existing GPS state for older fixes; otherwise select Replace or MergeUnavailable.
7. Validate coordinate pair, speed and heading.
8. Verify local clock availability; evaluate future tolerance and measurement age when possible.
9. Evaluate individual freshness states and invalidate expired fields; retain explicit freshness metadata when implemented.
10. Supply accepted results and GPS update decision for neighbour storage and link statistics.

Beacon Management owns beacon-specific validation decisions. Neighbour Management applies accepted decisions and maintains neighbour state. This is a functional responsibility requirement, not a file-refactoring plan. The inspected `receiveBeacon()` returns after structural checks; the caller must invoke `validateReceivedBeacon()` before any neighbour update. Verify all callers and the application of update decisions before declaring integration complete.

## 17. Neighbour presence versus GPS freshness

| Aspect | Neighbour presence | GPS freshness |
|---|---|---|
| Time basis | Local elapsed time since accepted reception | Original GPS fix time versus synchronized clock |
| Purpose | Determine whether node is still communicating | Determine whether mobility data is usable |
| Expiration | Remove neighbour under timeout policy | Invalidate affected mobility fields |
| Link information | Retained while neighbour is active | Not discarded solely due to GPS expiry |

Reception-time validation does not continuously expire stored fields between packets. Before geographic relay selection, stored measurement age must be re-evaluated or otherwise guaranteed current by a separate mechanism. This is outside the present received-beacon validation implementation.

## 18. Relevance to geographic multihop routing

Fresh coordinates support geographic progress and displacement calculations. Stale coordinates may still be useful but have greater uncertainty. Expired or unavailable positions cannot reliably support geographic progress. Fresh speed and heading can support movement and directional relevance estimates. A strong RSSI, SNR or PDR does not compensate for missing geographic information.

A future routing policy should explicitly handle stale and unverified measurements; the conservative approach is to exclude unverified positions from geographic decisions until their usability can be established. This is a routing recommendation, not a currently implemented scoring rule. Freshness does not establish GPS accuracy, authenticity or future motion.

## 19. Verification scenarios (BV-31)

The following are planned tests, not recorded test results. Use actual configured constants and verify both returned decisions and neighbour state.

| Test | Input or condition | Expected outcome |
|---|---|---|
| T01 | Valid 25-byte beacon | Accept if all mandatory checks pass |
| T02 | No packet | No update |
| T03 | 24 or 26 bytes | Reject |
| T04 | Missing expected byte | Reject |
| T05 | Wrong packet type | Reject |
| T06 | Valid unicast, not self | Accept identity |
| T07 | Locally administered unicast | Accept identity |
| T08 | All-zero, broadcast, multicast | Reject identity (proposed) |
| T09 | Own MAC | Reject |
| T10 | Duplicate sequence | Reject |
| T11 | Older sequence or half-range gap | Reject |
| T12 | 65535 → 0 | Accept rollover |
| T13 | Forward gap of five | Four estimated missing packets |
| T14 | New neighbour, arbitrary initial sequence | Establish baseline |
| T15 | Coordinate boundaries ±90, ±180 | Accept valid pair |
| T16 | Outside coordinate boundaries | Invalidate pair |
| T17 | One coordinate sentinel | Invalidate pair |
| T18 | Coordinates zero | Accept valid pair |
| T19 | Speed sentinel | Unavailable |
| T20 | Zero speed | Valid; special expiry policy |
| T21 | Speed above configured maximum | Clamp under existing policy |
| T22 | Heading 0 or 359 | Valid |
| T23 | Heading 360 or higher, non-sentinel | Invalidate heading |
| T24 | Timestamp zero or sentinel | Invalidate all GPS fields |
| T25 | Timestamp outside supported range | Invalidate all GPS fields |
| T26 | Clock unsynchronized or retrieval failure | Skip age checks; unverified metadata proposed |
| T27 | Future offset exactly L | Evaluate age using existing future branch |
| T28 | Future offset L + 1 ms | Invalidate GPS when age check reached |
| T29 | Past fix with known C, F and U | Age equals C − F + U |
| T30 | Newer GPS timestamp | Replace |
| T31 | Equal GPS timestamp | MergeUnavailable; no age reset |
| T32 | Older valid-range GPS timestamp | Preserve |
| T33 | Position age just below freshness boundary | Fresh |
| T34 | Position age exactly freshness boundary | Stale, if not expired |
| T35 | Position age exactly expiration boundary | Invalidate coordinates |
| T36 | Position with unavailable speed | Use configured fallback speed |
| T37 | Stationary and moving position thresholds | Verify max and adaptive bounds |
| T38 | Speed age at fresh/expire boundaries | Correct state and expiration |
| T39 | Zero-speed expiration boundary | Correct special expiration |
| T40 | Heading age at fresh/expire boundaries | Correct state and expiration |
| T41 | Mixed fresh, stale and expired fields | Retain only usable fields; preserve states when implemented |
| T42 | Repeated fix with expired field | No restoration or timestamp refresh |
| T43 | Older fix containing invalid fields | Stored GPS unchanged |
| T44 | Valid beacon with all GPS unavailable | Retain link information |
| T45 | Any rejected packet | No neighbour, last-seen or statistics mutation |
| T46 | Serialization round trip | Exactly 25 bytes; fields preserved |
| T47 | Every validation early return | No uninitialized or misleading metadata |

Build production and relevant system test environments; execute controlled receiver tests and hardware tests separately. Record expected and observed outcomes, configuration, pass/fail and evidence. A successful build is not proof of runtime correctness.

## 20. Validation threshold optimization (BV-32)

Keep existing thresholds until experimental evidence supports changes. Record actual configured values before testing.

| Parameter | Evaluation purpose |
|---|---|
| GPS_POSITION_FRESH_DISTANCE_M | Acceptable displacement before stale |
| GPS_POSITION_EXPIRE_DISTANCE_M | Displacement before expiration |
| GPS_POSITION_MIN_FRESH_MS / MAX_FRESH_MS | Freshness time bounds (verify exact identifiers) |
| GPS_POSITION_MIN_EXPIRE_MS / MAX_EXPIRE_MS | Expiration time bounds (verify exact identifiers) |
| GPS_POSITION_FALLBACK_SPEED_MPS | Behaviour when remote speed unavailable |
| GPS_SPEED_FRESH_MS / GPS_SPEED_EXPIRE_MS | Speed usability |
| GPS_ZERO_SPEED_EXPIRE_MS | Stationary speed usability |
| GPS_HEADING_FRESH_MS / GPS_HEADING_EXPIRE_MS | Heading usability |
| GPS_FUTURE_TIMESTAMP_TOLERANCE_MS | Clock offset tolerance |
| GPS_TIMESTAMP_AGE_UNCERTAINTY_MS | Conservative age compensation |

Suggested experimental method: establish a baseline with existing constants; collect timestamped reference and received GPS measurements under stationary, constant-speed, acceleration, braking and turning conditions; vary one threshold family at a time; repeat under different beacon intervals and clock offsets; compare position error, speed error, angular heading error, usable-field availability, false acceptance of outdated data, false invalidation of useful data and geographic relay selection outcomes. Report sample sizes, conditions and uncertainty. Choose thresholds balancing information availability and reliability rather than maximizing either alone. No experimental results are claimed here.

## 21. Limitations and open verification items

- GPS accuracy is not transmitted; range and age checks do not establish accuracy or authenticity.
- Single whole-second fix timestamp limits temporal resolution and assumes coherent snapshot measurements.
- Clock synchronization does not guarantee zero clock offset; age is an estimate.
- Unsynchronized clock prevents absolute age verification.
- Older fixes bypass later GPS checks; Preserve must be enforced by consumers.
- Stored GPS may expire between receptions; separate continuous or on-demand evaluation is needed for routing.
- Sequence reset after reboot is not explicitly handled.
- The inspected scheduler overwrites snapshot speed with an external speed; verify that it belongs to the same fix before relying on shared timestamp semantics.
- The inspected sender's speed rounding and receiver clamping should be checked against sentinel boundaries.
- Latest Copilot changes, actual configuration values, unchanged Core source, neighbour update integration and hardware test results have not been independently verified.

## 22. Complete Beacon Validation WBS traceability

Status refers to inspected source, not completed testing. Implemented means relevant logic is present; proposed means the requested enhancement was not present in that source.

| ID | Task | Section | Status |
|---|---|---|---|
| BV-01 | Beacon Packet Length Validation | 3.1 | Implemented |
| BV-02 | Beacon Packet Completeness Validation | 3.2 | Implemented |
| BV-03 | Beacon Packet Type Validation | 3.3 | Implemented |
| BV-04 | Beacon Node ID Validation | 4 | Format checks proposed |
| BV-05 | Self-Node Detection | 4 | Implemented |
| BV-06 | Duplicate Beacon Detection | 5 | Implemented |
| BV-07 | Beacon Sequence Ordering Validation | 5 | Implemented |
| BV-08 | Sequence Number Rollover Handling | 5 | Implemented |
| BV-09 | GPS Sentinel Value Validation | 6 | Implemented |
| BV-10 | Beacon Latitude Validation | 6.1 | Implemented |
| BV-11 | Beacon Longitude Validation | 6.1 | Implemented |
| BV-12 | Beacon Position Validation | 6.1 | Implemented |
| BV-13 | Beacon Speed Validation | 6.2 | Implemented |
| BV-14 | Beacon Heading Validation | 6.3 | Implemented |
| BV-15 | Beacon Timestamp Validation | 7.1 | Implemented |
| BV-16 | Local Clock Synchronization Verification | 7.2 | Implemented |
| BV-17 | Future Timestamp Validation | 7.3 | Implemented; threshold verification needed |
| BV-18 | Remote GPS Measurement Age Calculation | 7.3 | Implemented |
| BV-19 | Beacon Position Freshness Validation | 8–9, 12 | Partial; state retention proposed |
| BV-20 | Beacon Position Expiration Validation | 9 | Implemented |
| BV-21 | Beacon Speed Freshness and Expiration Validation | 10, 12 | Partial; state retention proposed |
| BV-22 | Beacon Heading Freshness and Expiration Validation | 11–12 | Partial; state retention proposed |
| BV-23 | GPS Measurement Timestamp Ordering | 13 | Implemented decisions |
| BV-24 | Invalid GPS Field Handling | 14 | Implemented |
| BV-25 | Invalid Beacon Rejection | 3–5, 14 | Partial; MAC checks and integration verification needed |
| BV-26 | Partial Beacon Acceptance | 14 | Implemented |
| BV-27 | GPS Validation Function Reusability | 15 | Implemented |
| BV-28 | Time Validation Function Reusability | 15 | Implemented |
| BV-29 | Beacon Validation Responsibility Consolidation | 16 | Requires cross-module verification |
| BV-30 | Beacon Validation Integration | 16 | Requires caller verification |
| BV-31 | Beacon Validation Testing | 19 | Test completion unverified |
| BV-32 | Beacon Validation Threshold Optimization | 20 | Pending experimental evaluation |

## 23. Conclusion

The received beacon validation design protects neighbour state from malformed packets and inappropriate mobility updates while preserving useful link information. The inspected implementation already provides most core mechanisms, including age-based expiration. Completing MAC format checks and retaining explicit freshness results will improve the validation interface for geographic routing. Final completion requires verification of the latest implementation, caller integration, actual configuration and test evidence. No changes to the transmitted 25-byte format are required.

### Source basis

- Original user-supplied Received Beacon Packet Validation document (`Pasted markdown(1).md`).
- Latest inspected `Beacon.h` supplied inline and `Beacon.cpp` (`Pasted text(6).txt`): generation 285–336; reception 409–484; validation 491–717; scheduling 767–805.
- Previously supplied GPS_Validation.cpp and Time_Manager.cpp behaviour and the 32-task Beacon Validation WBS.
- Subsequent design discussion and Copilot prompt for Node ID format checks and freshness metadata, treated as proposed rather than verified implementation.
