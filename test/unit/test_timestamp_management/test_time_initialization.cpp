/**
 * @file test_time_initialization.cpp
 * @brief TI-01 through TI-08 initialization and state tests.
 */

#include "test_time_helpers.h"

void testTI01InitialUnsynchronized() { TEST_ASSERT_FALSE(Time_IsSynchronized()); }
void testTI02SecondsAfterInitialization() { Time_Initialization(); TEST_ASSERT_EQUAL_UINT32(0, Time_GetCurrentTimestamp()); }
void testTI03MillisecondsAfterInitialization() { Time_Initialization(); uint64_t v=123; TEST_ASSERT_FALSE(Time_GetCurrentTimestampMilliseconds(v)); TEST_ASSERT_EQUAL_UINT64(123,v); }
void testTI04SuccessfulSyncStatus() { TEST_ASSERT_TRUE(Time_Synchronization(TEST_VALID_TIMESTAMP_MS)); TEST_ASSERT_TRUE(Time_IsSynchronized()); }
void testTI05InitializationClearsSync() { TEST_ASSERT_TRUE(Time_Synchronization(TEST_VALID_TIMESTAMP_MS)); Time_Initialization(); TEST_ASSERT_FALSE(Time_IsSynchronized()); }
void testTI06ResetTimestampUnavailable() { TEST_ASSERT_TRUE(Time_Synchronization(TEST_VALID_TIMESTAMP_MS)); Time_Initialization(); uint64_t v=123; TEST_ASSERT_FALSE(Time_GetCurrentTimestampMilliseconds(v)); TEST_ASSERT_EQUAL_UINT64(123,v); }
void testTI07RepeatedInitialization() { Time_Initialization(); Time_Initialization(); TEST_ASSERT_FALSE(Time_IsSynchronized()); TEST_ASSERT_EQUAL_UINT32(0,Time_GetCurrentTimestamp()); }
void testTI08SyncAfterReinitialization() { Time_Initialization(); TEST_ASSERT_TRUE(Time_Synchronization(TEST_VALID_TIMESTAMP_MS)); TEST_ASSERT_TRUE(Time_IsSynchronized()); }
