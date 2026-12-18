/**
 * @file test_timestamp_validation.cpp
 * @brief TV-01 through TV-10 timestamp range validation tests.
 */

#include "test_time_helpers.h"

void testTV01ValidWithinRange() { TEST_ASSERT_TRUE(Time_IsTimestampReasonable(TEST_VALID_TIMESTAMP_MS)); }
void testTV02ExactMinimum() { TEST_ASSERT_TRUE(Time_IsTimestampReasonable(TEST_MIN_TIMESTAMP_MS)); }
void testTV03ExactMaximum() { TEST_ASSERT_TRUE(Time_IsTimestampReasonable(TEST_MAX_TIMESTAMP_MS)); }
void testTV04BelowMinimum() { TEST_ASSERT_FALSE(Time_IsTimestampReasonable(TEST_MIN_TIMESTAMP_MS - 1)); }
void testTV05AboveMinimum() { TEST_ASSERT_TRUE(Time_IsTimestampReasonable(TEST_MIN_TIMESTAMP_MS + 1)); }
void testTV06BelowMaximum() { TEST_ASSERT_TRUE(Time_IsTimestampReasonable(TEST_MAX_TIMESTAMP_MS - 1)); }
void testTV07AboveMaximum() { TEST_ASSERT_FALSE(Time_IsTimestampReasonable(TEST_MAX_TIMESTAMP_MS + 1)); }
void testTV08Zero() { TEST_ASSERT_FALSE(Time_IsTimestampReasonable(0)); }
void testTV09UnixSeconds() { TEST_ASSERT_FALSE(Time_IsTimestampReasonable(1767225600ULL)); }
void testTV10MaximumUint64() { TEST_ASSERT_FALSE(Time_IsTimestampReasonable(UINT64_MAX)); }
