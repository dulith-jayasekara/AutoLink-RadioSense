/**
 * @file test_time_synchronization.cpp
 * @brief TS-01 through TS-18 clock synchronization tests.
 */

#include "test_time_helpers.h"

void testTS01ValidSync() { TEST_ASSERT_TRUE(Time_Synchronization(TEST_VALID_TIMESTAMP_MS)); TEST_ASSERT_EQUAL_UINT32(1,Time_TestGetSettimeofdayCallCount()); }
void testTS02MinimumSync() { TEST_ASSERT_TRUE(Time_Synchronization(TEST_MIN_TIMESTAMP_MS)); }
void testTS03MaximumSync() { TEST_ASSERT_TRUE(Time_Synchronization(TEST_MAX_TIMESTAMP_MS)); }
void testTS04BelowRange() { TEST_ASSERT_FALSE(Time_Synchronization(TEST_MIN_TIMESTAMP_MS-1)); TEST_ASSERT_FALSE(Time_IsSynchronized()); }
void testTS05AboveRange() { TEST_ASSERT_FALSE(Time_Synchronization(TEST_MAX_TIMESTAMP_MS+1)); TEST_ASSERT_FALSE(Time_IsSynchronized()); }
void testTS06ZeroSync() { TEST_ASSERT_FALSE(Time_Synchronization(0)); }
void testTS07WholeSecondArgument() { TEST_ASSERT_TRUE(Time_Synchronization(1767225600000ULL)); TEST_ASSERT_EQUAL_INT64(1767225600LL,Time_TestGetRecordedSeconds()); TEST_ASSERT_EQUAL_INT32(0,Time_TestGetRecordedMicroseconds()); }
void testTS08FractionalArgument() { TEST_ASSERT_TRUE(Time_Synchronization(1767225600789ULL)); TEST_ASSERT_EQUAL_INT64(1767225600LL,Time_TestGetRecordedSeconds()); TEST_ASSERT_EQUAL_INT32(789000,Time_TestGetRecordedMicroseconds()); }
void testTS09ZeroRemainder() { TEST_ASSERT_TRUE(Time_Synchronization(1767225600000ULL)); TEST_ASSERT_EQUAL_INT32(0,Time_TestGetRecordedMicroseconds()); }
void testTS10MaximumRemainder() { TEST_ASSERT_TRUE(Time_Synchronization(1767225600999ULL)); TEST_ASSERT_EQUAL_INT32(999000,Time_TestGetRecordedMicroseconds()); }
void testTS11FailedClockUpdate() { Time_TestSetSettimeofdaySuccess(false); TEST_ASSERT_FALSE(Time_Synchronization(TEST_VALID_TIMESTAMP_MS)); TEST_ASSERT_FALSE(Time_IsSynchronized()); }
void testTS12InvalidFirstSync() { TEST_ASSERT_FALSE(Time_Synchronization(0)); TEST_ASSERT_FALSE(Time_IsSynchronized()); }
void testTS13RepeatedValidSync() { TEST_ASSERT_TRUE(Time_Synchronization(1767225600789ULL)); TEST_ASSERT_TRUE(Time_Synchronization(1767225601888ULL)); uint64_t v=0; TEST_ASSERT_TRUE(Time_GetCurrentTimestampMilliseconds(v)); TEST_ASSERT_EQUAL_UINT64(1767225601888ULL,v); }
void testTS14InvalidResyncPreservesState() { TEST_ASSERT_TRUE(Time_Synchronization(TEST_VALID_TIMESTAMP_MS)); uint32_t calls=Time_TestGetSettimeofdayCallCount(); TEST_ASSERT_FALSE(Time_Synchronization(0)); TEST_ASSERT_TRUE(Time_IsSynchronized()); TEST_ASSERT_EQUAL_UINT32(calls,Time_TestGetSettimeofdayCallCount()); }
void testTS15FailedResyncPreservesState() { TEST_ASSERT_TRUE(Time_Synchronization(TEST_VALID_TIMESTAMP_MS)); Time_TestSetMillis(250); Time_TestSetSettimeofdaySuccess(false); TEST_ASSERT_FALSE(Time_Synchronization(1767225601888ULL)); TEST_ASSERT_TRUE(Time_IsSynchronized()); }
void testTS16EarlierResyncAccepted() { TEST_ASSERT_TRUE(Time_Synchronization(1767225600789ULL)); TEST_ASSERT_TRUE(Time_Synchronization(1767225599788ULL)); uint64_t v=0; TEST_ASSERT_TRUE(Time_GetCurrentTimestampMilliseconds(v)); TEST_ASSERT_EQUAL_UINT64(1767225599788ULL,v); }
void testTS17LaterResyncAccepted() { TEST_ASSERT_TRUE(Time_Synchronization(1767225599788ULL)); TEST_ASSERT_TRUE(Time_Synchronization(1767225600789ULL)); uint64_t v=0; TEST_ASSERT_TRUE(Time_GetCurrentTimestampMilliseconds(v)); TEST_ASSERT_EQUAL_UINT64(1767225600789ULL,v); }
void testTS18InvalidSyncNoClockCall() { uint32_t calls=Time_TestGetSettimeofdayCallCount(); TEST_ASSERT_FALSE(Time_Synchronization(0)); TEST_ASSERT_EQUAL_UINT32(calls,Time_TestGetSettimeofdayCallCount()); }
