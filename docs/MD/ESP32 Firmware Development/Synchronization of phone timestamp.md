# Phone time synchronization

The Android app sends the phone's Unix time in milliseconds to the ESP32 HTTP
device API when GPS sharing starts. The ESP32 validates the value and uses
`settimeofday()` to set the system clock. If the first synchronization fails,
the app retries it before sending a later GPS fix. No extra phone permission is
needed for reading the clock.

The prototype accepts timestamps from 2020-01-01 through 2100-01-01 UTC. Adjust
`MIN_PHONE_TIMESTAMP_MS` and `MAX_PHONE_TIMESTAMP_MS` in `Time_Manager.cpp` if
the deployment needs a different range. The browser clock is trusted as the
time source, so a phone with an incorrect clock can set an incorrect ESP32
clock.

After synchronization, the accepted phone time is kept as a timestamp base.
The synchronized clock is used to calculate GPS measurement age and validate
received beacon timestamps. An outgoing beacon carries the timestamp of its
GPS fix, in whole Unix seconds, rather than the current clock time. The
existing four-byte field is unchanged. Time is marked unsynchronized after
every restart or power loss; without an RTC or network time source it must be
synchronized from a phone again.

## Check with two nodes

1. Build and upload the production firmware to both nodes. Install the Android
   app build containing live GPS sharing.
2. Join the first node's Wi-Fi from the phone and enable live GPS sharing in
   the app's GPS Status page.
3. Check that node's Serial Monitor for `System clock synchronized to Unix
   seconds` and `GPS fix accepted`, then wait for a beacon. Its transmit log
   should show the GPS fix timestamp in Unix seconds.
4. Check the second node's receive log. It should decode the same fix timestamp
   from the first node's beacon. Synchronize the second node from the app too
   if you want it to perform age checks against its local clock.
5. Disconnect the phone. The node retains the last accepted GPS fix until the
   firmware's freshness rules mark its fields unavailable. Restarting the node
   clears the synchronized clock and GPS snapshot; the app must synchronize
   time and deliver a new fix again.
