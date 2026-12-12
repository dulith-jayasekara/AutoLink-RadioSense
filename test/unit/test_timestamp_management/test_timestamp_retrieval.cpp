/**
 * @file test_timestamp_retrieval.cpp
 * @brief TR-01 through TR-12 timestamp getter tests.
 */

#include "test_time_helpers.h"

void testTR01UnsynchronizedSeconds() { TEST_ASSERT_EQUAL_UINT32(0,Time_GetCurrentTimestamp()); }
void testTR02UnsynchronizedMillis() { uint64_t v=0; TEST_ASSERT_FALSE(Time_GetCurrentTimestampMilliseconds(v)); }
void testTR03UnsynchronizedOutputPreserved() { uint64_t v=123456ULL; TEST_ASSERT_FALSE(Time_GetCurrentTimestampMilliseconds(v)); TEST_ASSERT_EQUAL_UINT64(123456ULL,v); }
void testTR04ImmediateSeconds() { TEST_ASSERT_TRUE(Time_Synchronization(1767225600789ULL)); TEST_ASSERT_EQUAL_UINT32(1767225600U,Time_GetCurrentTimestamp()); }
void testTR05ImmediateMillis() { TEST_ASSERT_TRUE(Time_Synchronization(1767225600789ULL)); uint64_t v=0; TEST_ASSERT_TRUE(Time_GetCurrentTimestampMilliseconds(v)); TEST_ASSERT_EQUAL_UINT64(1767225600789ULL,v); }
void testTR06FractionalSecondsOmitRemainder() { TEST_ASSERT_TRUE(Time_Synchronization(1767225600789ULL)); TEST_ASSERT_EQUAL_UINT32(1767225600U,Time_GetCurrentTimestamp()); }
void testTR07FractionalMillisPreserved() { TEST_ASSERT_TRUE(Time_Synchronization(1767225600789ULL)); uint64_t v=0; TEST_ASSERT_TRUE(Time_GetCurrentTimestampMilliseconds(v)); TEST_ASSERT_EQUAL_UINT64(1767225600789ULL,v); }
void testTR08RepeatedWithoutElapsedTime() { TEST_ASSERT_TRUE(Time_Synchronization(1767225600789ULL)); uint64_t a=0,b=0; TEST_ASSERT_TRUE(Time_GetCurrentTimestampMilliseconds(a)); TEST_ASSERT_TRUE(Time_GetCurrentTimestampMilliseconds(b)); TEST_ASSERT_EQUAL_UINT64(a,b); }
void testTR09SecondsAfterElapsed() { TEST_ASSERT_TRUE(Time_Synchronization(1767225600789ULL)); Time_TestAdvanceMillis(2500); TEST_ASSERT_EQUAL_UINT32(1767225603U,Time_GetCurrentTimestamp()); }
void testTR10MillisAfterElapsed() { TEST_ASSERT_TRUE(Time_Synchronization(1767225600789ULL)); Time_TestAdvanceMillis(2500); uint64_t v=0; TEST_ASSERT_TRUE(Time_GetCurrentTimestampMilliseconds(v)); TEST_ASSERT_EQUAL_UINT64(1767225603289ULL,v); }
void testTR11BothGettersConsistent() { TEST_ASSERT_TRUE(Time_Synchronization(1767225600789ULL)); Time_TestSetMillis(1250); uint32_t s=Time_GetCurrentTimestamp(); uint64_t ms=0; TEST_ASSERT_TRUE(Time_GetCurrentTimestampMilliseconds(ms)); TEST_ASSERT_EQUAL_UINT32(1767225602U,s); TEST_ASSERT_EQUAL_UINT64(1767225602039ULL,ms); }
void testTR12GetterAfterResync() { TEST_ASSERT_TRUE(Time_Synchronization(1767225600789ULL)); Time_TestAdvanceMillis(1000); TEST_ASSERT_TRUE(Time_Synchronization(1767225610888ULL)); uint64_t v=0; TEST_ASSERT_TRUE(Time_GetCurrentTimestampMilliseconds(v)); TEST_ASSERT_EQUAL_UINT64(1767225610888ULL,v); }
