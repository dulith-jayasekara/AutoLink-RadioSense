# AutoLink RadioSense

## ESP32--Mobile Application Neighbour Table Synchronization Strategy

**Document purpose:** Define the agreed architecture, data flow,
synchronization strategy, data ownership rules, caching behaviour, and
implementation boundaries for integrating the existing ESP32 firmware
neighbour table with the existing React Native mobile application's
Neighbours page.

**Status:** Design agreement\
**Scope:** Read-only neighbour-table retrieval and mobile-side snapshot
synchronization\
**Out of scope:** Direct messaging integration and changes to the
Neighbours page UI design

------------------------------------------------------------------------

## 1. Objective

The current Neighbours page in the AutoLink RadioSense mobile
application displays demonstration data. The objective is to replace
those demonstration values with real neighbour information maintained by
the ESP32 firmware.

The integration must:

-   Retrieve the actual neighbour table maintained by the ESP32.
-   Transfer the complete neighbour-table snapshot to the mobile
    application over the local Wi-Fi connection.
-   Poll for a fresh snapshot every **2 seconds** while the Neighbours
    page is active.
-   Store the latest successfully received snapshot in an
    application-side local cache.
-   Reconcile the new snapshot against the cached snapshot by inserting,
    updating, deleting, or retaining entries.
-   Supply application-ready data to the existing Neighbours page
    without changing its design or layout.

The ESP32 remains the authority for neighbour discovery, neighbour
information, and neighbour lifecycle management.

## 2. Core architectural principles

The following principles govern the integration.

1.  **ESP32 is the single source of truth for network-derived neighbour
    information.** The mobile application must not independently
    discover or manage LoRa neighbours.
2.  **The integration is read-only and unidirectional in terms of
    neighbour data.** The application may request a snapshot, but it
    must never send neighbour-table updates or modification commands to
    the ESP32.
3.  **The application uses complete snapshots.** It retrieves the whole
    current neighbour table rather than synchronizing individual entry
    changes.
4.  **The mobile application maintains a local cache.** The UI must not
    consume raw network responses directly.
5.  **NodeID is the primary key.** The full ESP32 Wi-Fi MAC address
    uniquely identifies each neighbour.
6.  **Neighbour names are app-only metadata.** Names are not part of the
    firmware neighbour table or neighbour-table communication payload.
7.  **Existing firmware neighbour-management logic is preserved.** The
    integration must not duplicate or rewrite beacon validation,
    sequence handling, duplicate detection, neighbour updates, or
    stale-neighbour handling.
8.  **The existing Neighbours page UI remains unchanged.** Only its data
    source and the internal data flow are integrated.

## 3. High-level architecture

``` text
OTHER ESP32 NODES
       |
       | LoRa beacons
       v
LOCAL ESP32 NODE
       |
       v
Existing beacon reception and processing
       |
       v
Existing Neighbour Management
       |
       v
AUTHORITATIVE ESP32 NEIGHBOUR TABLE
       |
       v
Read-only neighbour snapshot interface
       |
       | Local Wi-Fi
       v
MOBILE APPLICATION
       |
       v
Mobile communication service
       |
       v
Response parsing and basic integrity checks
       |
       v
Neighbour repository
       |
       v
Local neighbour snapshot cache
       |
       v
Application state management
       |
       v
EXISTING NEIGHBOURS PAGE
```

The mobile application is a consumer of the ESP32 neighbour table. It
does not participate in the firmware's neighbour-management process.

## 4. Data ownership and fields

### 4.1 Firmware-owned neighbour information

The ESP32 neighbour table is the source for all network-derived fields
that are actually maintained by the existing firmware.

Expected fields for the application include:

  -----------------------------------------------------------------------
  Information                         Source / ownership
  ----------------------------------- -----------------------------------
  NodeID (full MAC address)           ESP32 neighbour table

  Displacement                        ESP32 neighbour table, if
                                      stored/calculated there

  RSSI                                ESP32 neighbour table

  SNR                                 ESP32 neighbour table

  Last Seen / last beacon information ESP32 neighbour table

  Active / stale / unavailable status Existing firmware neighbour status
                                      and timeout logic, where exposed
  -----------------------------------------------------------------------

The exact field names, types, units, and representation in the transfer
response must be derived by inspecting the existing firmware
implementation. Do not invent fields or change the meaning of existing
values merely to fit the mobile UI.

The snapshot includes `lastReceivedTimestampMs`, the receiving ESP32's
phone-synchronized Unix time in milliseconds when it accepts the latest
beacon. The app shows it as local date and time. A zero value means the
receiver clock is not synchronized, so the app displays `Unavailable`
rather than an uptime value.

### 4.2 Application-owned neighbour names

The firmware neighbour table does **not** contain a neighbour-name
field.

Neighbour names are custom labels added for user convenience in the
mobile application. They must therefore:

-   Be excluded from the ESP32 neighbour-table response.
-   Be excluded from firmware neighbour-table structures and
    neighbour-management logic.
-   Never be sent to the ESP32 as part of this synchronization.
-   Be stored separately in the mobile application.
-   Be associated with a neighbour using its full MAC address (NodeID).

Example application-side mapping:

``` json
{
  "AA:BB:CC:DD:EE:01": "Node001",
  "AA:BB:CC:DD:EE:02": "Node002"
}
```

When preparing data for display, the application combines the
firmware-owned neighbour snapshot with the app-owned name mapping by
matching NodeID.

The MAC address, not the display name or list position, is the identity
key. If a neighbour disappears from the current table and later returns,
its previous custom name can be retained and associated with the same
MAC address.

## 5. Communication direction and access model

The neighbour-table integration must be read-only.

### Allowed communication

1.  The mobile application sends a request asking for the current
    neighbour-table snapshot.
2.  The ESP32 reads its existing neighbour table safely.
3.  The ESP32 returns the complete snapshot to the application.
4.  The application processes and caches the received data.

### Prohibited communication

The mobile application must not:

-   Add a neighbour to the ESP32 table.
-   Remove a neighbour from the ESP32 table.
-   Modify any neighbour entry.
-   Send RSSI, SNR, displacement, last-seen values, or status updates to
    the ESP32.
-   Send custom neighbour names to the ESP32.
-   Send commands that alter neighbour-management behaviour.

The app's request is a read request only. The ESP32 remains responsible
for all table changes as a result of its existing LoRa beacon and
neighbour-management pipeline.

## 6. ESP32 read-only snapshot interface

The firmware must expose a read-only interface that allows the mobile
application to retrieve the current neighbour table.

An illustrative HTTP-style endpoint could be:

``` http
GET /api/neighbours
```

This is an example of the request contract, not a requirement to retain
the Captive Portal's HTTP server. The final transport and interface must
fit the project's chosen local app-to-ESP32 communication service.

The implementation must first inspect the existing firmware
communication architecture. It should reuse a suitable existing service
where possible and avoid creating competing servers or unnecessary
communication stacks.

The response must represent the complete current neighbour table. Its
exact schema must be based on the real firmware data structure.

Illustrative response only:

``` json
{
  "success": true,
  "neighbours": [
    {
      "nodeId": "AA:BB:CC:DD:EE:01",
      "displacement": 125.5,
      "rssi": -76,
      "snr": 8.5,
      "lastSeenAgeMs": 2300,
      "active": true
    }
  ]
}
```

The example does not prescribe exact field names, types, units, or
whether the firmware should return an age or a timestamp. Those details
must be established from the existing implementation.

### Safe snapshot retrieval

The ESP32 may update the neighbour table while a request is being
processed. The interface must therefore obtain a consistent snapshot
using the synchronization approach appropriate to the existing firmware,
such as a short critical section, mutex, or safe copy operation.

The interface must not hold a lock or block neighbour-management work
for an unnecessarily long period while transmitting the response.

The interface is read-only: it must not change the underlying neighbour
table while preparing or returning a snapshot.

## 7. Synchronization method: periodic polling

The agreed synchronization strategy is **periodic polling**.

-   **Polling interval:** 2 seconds.
-   **Snapshot type:** Complete neighbour-table snapshot.
-   **Initiator:** Mobile application.
-   **Data provider:** ESP32 firmware.
-   **Transport:** Local Wi-Fi connection.

### Polling lifecycle

1.  When the user opens the Neighbours page, the app immediately
    requests a complete snapshot.
2.  After a successful response, the app validates and parses it.
3.  The app reconciles the received snapshot with its local cache.
4.  The updated cache is published to application state.
5.  While the Neighbours page remains active, the app repeats the
    request every 2 seconds.
6.  When the user leaves the Neighbours page, page-specific polling is
    paused.
7.  When the user returns to the page, the app immediately requests a
    fresh snapshot and resumes the 2-second polling cycle.

The polling mechanism should avoid overlapping requests. If one request
has not completed, the app should not start another request that could
create concurrent or out-of-order snapshot processing.

The 2-second interval is the agreed initial setting and can be adjusted
after practical testing if necessary.

### Why polling is appropriate

The neighbour table is small, and transferring the complete snapshot
over local Wi-Fi is expected to involve a modest amount of data. Polling
is simple to implement and recover after disconnections. It avoids the
extra persistent-connection and event-delivery complexity of WebSockets
or other event-driven mechanisms.

An ESP32 hardware/software interrupt is not itself a way to notify a
React Native application. An interrupt is local to the firmware.
Delivering an event to the phone would still require a network
notification mechanism and connection management. That complexity is not
required for the initial integration.

## 8. Complete snapshot synchronization and cache reconciliation

The mobile application must receive the complete neighbour table on
every successful poll.

It must not treat each response as an individual entry update. Instead,
it compares the newly received complete snapshot against the existing
local cache using NodeID as the unique key.

For each valid complete snapshot, the repository performs the following
logical operations:

  -----------------------------------------------------------------------
  Comparison result                   Cache operation
  ----------------------------------- -----------------------------------
  NodeID exists in both old cache and Update the cached firmware-owned
  new snapshot                        fields

  NodeID exists in new snapshot but   Insert a new neighbour entry
  not old cache                       

  NodeID exists in old cache but not  Remove it from the current
  new snapshot                        neighbour snapshot cache

  NodeID and its relevant fields are  Retain the existing entry or avoid
  unchanged                           an unnecessary UI update
  -----------------------------------------------------------------------

Example:

**Previous cached snapshot**

  NodeID                RSSI   SNR
  ------------------- ------ -----
  AA:BB:CC:DD:EE:01      -76   8.5
  AA:BB:CC:DD:EE:02      -89   5.2

**New complete ESP32 snapshot**

  NodeID                RSSI   SNR
  ------------------- ------ -----
  AA:BB:CC:DD:EE:01      -72   9.1
  AA:BB:CC:DD:EE:03      -81   7.0

**Reconciliation result**

-   `AA:BB:CC:DD:EE:01`: update the existing entry.
-   `AA:BB:CC:DD:EE:02`: remove it from the current neighbour snapshot
    cache because it is absent from the successfully received complete
    snapshot.
-   `AA:BB:CC:DD:EE:03`: insert a new entry.

The application must not use array indexes or list positions to identify
neighbours.

### Important deletion rule

Deletion from the current neighbour snapshot cache must not
automatically delete the separate application-side custom-name mapping.
Retaining the mapping allows a previously known device to keep its
custom name if it reappears.

The application may have a separate future policy for cleaning up old
name mappings, but that is distinct from synchronizing the current ESP32
neighbour table.

## 9. Local cache and repository

The mobile application must introduce a local data layer between network
communication and the UI.

Recommended logical responsibilities:

  -----------------------------------------------------------------------
  Layer                               Responsibility
  ----------------------------------- -----------------------------------
  Mobile communication service        Request and receive the ESP32
                                      snapshot over Wi-Fi

  Response parser                     Parse the response and perform
                                      basic response checks

  Neighbour repository                Coordinate retrieval,
                                      reconciliation, and cache updates

  Neighbour snapshot cache            Hold the latest successfully
                                      received complete snapshot

  Name mapping store                  Maintain app-only custom names
                                      keyed by NodeID

  Application state management        Publish application-ready neighbour
                                      data to subscribed screens

  Existing Neighbours page            Render the supplied data without
                                      knowing the network protocol
  -----------------------------------------------------------------------

### Cache type

An **in-memory cache** is sufficient for the current requirement.

The immediate objective is to hold the latest neighbour snapshot while
the application is running. A persistent database such as SQLite is not
required for this initial integration.

Persistent storage such as AsyncStorage or SQLite can be considered
later if the project needs snapshots or user-defined names to survive
application restarts. That decision should be made separately and should
not complicate the initial integration.

### UI data flow

The existing Neighbours page must not directly consume raw ESP32
responses.

Instead:

``` text
ESP32 response
     |
     v
Communication service
     |
     v
Parser and basic response checks
     |
     v
Neighbour repository
     |
     v
Local cache reconciliation
     |
     v
Application state
     |
     v
Existing Neighbours page
```

The UI receives application-ready neighbour objects. The repository
combines firmware-owned fields with app-owned custom names using NodeID.

## 10. Validation boundaries

The mobile application does **not** need to repeat the ESP32's
neighbour-management or beacon-validation algorithms.

The following remain the responsibility of the existing firmware and
must not be duplicated in the mobile application:

-   Beacon validation.
-   Beacon sequence handling.
-   Duplicate beacon detection.
-   Neighbour-table update logic.
-   Neighbour freshness and stale-neighbour timeout decisions.
-   Existing neighbour-management status logic.

However, the mobile application must perform basic communication and
response-integrity checks. This is not a second implementation of
neighbour management; it protects the local cache from malformed,
incomplete, or failed responses.

Minimum app-side checks:

-   Confirm that the request completed successfully.
-   Confirm that the response can be parsed.
-   Confirm that the response has the expected top-level structure.
-   Confirm that the neighbour collection is present and has the
    expected type.
-   Check that each entry has the required fields and expected basic
    data types.
-   Check that NodeID is present and usable as the unique key.
-   Reject a malformed or incomplete snapshot rather than reconciling it
    into the cache.

The app should not independently decide whether a neighbour is stale
based on a second timeout. The firmware's existing neighbour status and
timeout logic remains authoritative.

### Failed or malformed response rule

Only a successfully received and accepted complete snapshot may
replace/reconcile the current cache.

If a request fails, times out, cannot be parsed, or fails the basic
response checks:

-   Do not clear the cache.
-   Do not delete entries.
-   Do not partially apply the response.
-   Retain the last successfully received snapshot.
-   Record or expose the synchronization failure state separately from
    the neighbour list.

An empty neighbour list is valid only when it is received as a
successful, well-formed complete snapshot from the ESP32. It must not be
inferred from a failed request.

## 11. Connection and synchronization status

The application should internally track at least:

-   **Last successful synchronization time:** When the most recent valid
    complete snapshot was received and applied.
-   **Communication status:** Whether the application can currently
    retrieve data from the ESP32.
-   **Cached snapshot availability:** Whether a previous successful
    snapshot is available to display.

This prevents old cached information from being presented as though it
were freshly synchronized.

During a temporary Wi-Fi or communication failure, the app should retain
the last successful snapshot. The UI design is not to be changed for
this integration; any existing status presentation should be reused
where appropriate, and no new visual redesign is part of this scope.

When communication resumes, the app should immediately request a new
complete snapshot and reconcile the cache.

## 12. Existing Neighbours UI: strict preservation

The current Neighbours page design must remain exactly as it is.

The integration must not change:

-   Page layout or structure.
-   Colours or theme styling.
-   Typography.
-   Cards or list-item design.
-   Icons.
-   Buttons.
-   Navigation.
-   Existing Node Name presentation.
-   Chat icon or direct-messaging UI.

Only the source of the neighbour data and the internal data-handling
path should change.

The existing chat icon and direct-messaging feature must remain in the
UI, but direct messaging backend integration is explicitly deferred.
This work must not implement message sending, message receiving, chat
persistence, or a messaging protocol.

## 13. Firmware preservation and implementation boundaries

The implementation must inspect the existing firmware before making
changes.

The firmware-side work should be limited to exposing a safe, read-only
snapshot of the existing neighbour table through the selected local
communication interface.

Do not rewrite or unnecessarily modify:

-   LoRa reception or transmission behaviour.
-   Beacon packet format.
-   Beacon validation.
-   Sequence checking.
-   Duplicate detection.
-   Existing neighbour-management algorithms.
-   Existing neighbour timeout or freshness logic.
-   Routing, hazard filtering, or store-carry-forward modules.

The integration must not add a neighbour-name field to firmware
structures or firmware communication payloads.

If a minimal interface or synchronization adjustment is required to
safely read the table, keep it isolated and do not change the
neighbour-management algorithm.

## 14. Testing strategy

Testing should verify the firmware snapshot interface, mobile
repository, cache reconciliation, and unchanged UI.

### ESP32 interface tests

-   Retrieve a snapshot when the neighbour table is empty.
-   Retrieve a snapshot containing one neighbour.
-   Retrieve a snapshot containing multiple neighbours.
-   Verify that returned fields match the actual firmware table.
-   Verify that custom neighbour names are not present.
-   Verify that retrieval does not modify the neighbour table.
-   Verify that snapshot reading does not interfere with
    neighbour-management updates.

### Mobile synchronization tests

-   Initial snapshot inserts all received neighbours.
-   Existing NodeIDs are updated correctly.
-   New NodeIDs are inserted.
-   NodeIDs absent from a successful complete snapshot are removed from
    the current cache.
-   Unchanged entries do not cause unnecessary state updates.
-   Name mappings remain associated with the correct MAC addresses.
-   Duplicate or unusable NodeIDs in a malformed response are handled
    safely according to the response contract.
-   A failed request does not clear or partially modify the cache.
-   A valid empty snapshot clears the current neighbour list.
-   Polling occurs every 2 seconds while the page is active.
-   Polling pauses when the page is inactive.
-   Opening or returning to the page triggers an immediate refresh.
-   Reconnection triggers an immediate refresh.
-   Overlapping or out-of-order requests cannot overwrite a newer
    accepted snapshot with an older one.

### UI preservation tests

-   The existing Neighbours page layout is unchanged.
-   Existing visual styling and components are unchanged.
-   The existing chat icon remains present.
-   Real values replace demonstration values.
-   Custom names continue to display correctly.
-   Light and Dark Mode presentation remains unchanged.

### Physical integration tests

Test with multiple ESP32 nodes transmitting real LoRa beacons. Confirm
that changes in the actual firmware neighbour table are reflected in the
mobile application through successive Wi-Fi snapshots.

Clearly distinguish successful builds and software-level tests from
tests that require physical ESP32 and LoRa hardware.

## 15. Agreed design decisions summary

  -----------------------------------------------------------------------
  Design area                         Agreed decision
  ----------------------------------- -----------------------------------
  Source of network neighbour         Existing ESP32 neighbour table
  information                         

  Synchronization direction           Read-only neighbour data flow from
                                      ESP32 to app; app initiates
                                      retrieval requests

  App-to-ESP32 neighbour writes       Prohibited

  Communication medium                Local Wi-Fi

  Synchronization method              Periodic polling

  Polling interval                    2 seconds

  Transfer unit                       Complete neighbour-table snapshot

  Mobile data layer                   Communication service + parser +
                                      repository

  Local cache                         In-memory snapshot cache initially

  Reconciliation                      Insert, update, delete, retain

  Unique primary key                  Full MAC address / NodeID

  Neighbour names                     App-only custom metadata, stored
                                      separately and keyed by MAC

  Firmware neighbour validation       Existing firmware only; do not
                                      duplicate in app

  App-side checks                     Basic transport, parsing,
                                      structure, and data-integrity
                                      checks

  Failed request handling             Preserve last successful cache; do
                                      not reconcile failed data

  Stale-neighbour decisions           Existing ESP32 logic

  UI design                           No changes

  Direct messaging                    Keep existing UI; backend
                                      integration deferred

  Persistent database                 Not required initially; consider
                                      later only if needed
  -----------------------------------------------------------------------

## 16. Implementation sequence

A sensible implementation sequence is:

1.  **Inspect the existing firmware neighbour table.** Identify its
    exact structure, fields, types, units, update behaviour, and
    synchronization requirements.
2.  **Inspect the existing ESP32 local communication service.**
    Determine the most appropriate way to expose a read-only complete
    snapshot without depending on retired Captive Portal components or
    creating duplicate servers.
3.  **Implement the read-only snapshot interface.** Return a consistent
    representation of the current table without modifying its contents
    or management logic.
4.  **Inspect the mobile Neighbours page and app architecture.**
    Identify the current demo-data source, state-management approach,
    and existing communication services.
5.  **Implement the mobile communication service and parser.** Request
    and parse the complete snapshot.
6.  **Implement the neighbour repository and in-memory cache.**
    Reconcile snapshots using NodeID and preserve app-only name
    mappings.
7.  **Connect the repository to the existing UI.** Replace demo data
    with repository-provided data without changing any UI design.
8.  **Implement the 2-second page-active polling lifecycle.** Prevent
    overlapping requests and refresh immediately on page entry and
    reconnection.
9.  **Test failure handling and physical integration.** Verify that
    failed responses do not corrupt or clear the cache and that real
    LoRa neighbour changes appear in the app.

------------------------------------------------------------------------

## 17. Final architectural statement

The AutoLink RadioSense ESP32 firmware remains solely responsible for
maintaining its neighbour table through the existing LoRa beacon
reception and Neighbour Management pipeline.

The mobile application periodically requests the complete
neighbour-table snapshot over local Wi-Fi every 2 seconds while the
Neighbours page is active. It performs basic response-integrity checks,
reconciles each successfully received snapshot against an in-memory
local cache using the full MAC address (NodeID) as the primary key, and
supplies application-ready data to the existing Neighbours page.

Custom neighbour names remain exclusively within the mobile application
and are stored separately as metadata associated with NodeID. They are
never included in neighbour-table communication or firmware
neighbour-management logic.

The integration is read-only: the app requests and receives neighbour
information but never sends neighbour updates or modification commands
to the ESP32. Existing firmware neighbour-management algorithms and the
existing Neighbours page design remain unchanged. Direct messaging
backend integration is deferred.

**In short: the ESP32 manages the neighbours; the app retrieves complete
snapshots, maintains a local cache, and displays the information.**
