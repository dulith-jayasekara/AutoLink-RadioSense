/**
 * @file test_timestamp_parsing.cpp
 * @brief TP-01 through TP-20 timestamp parsing tests.
 */

#include "test_time_helpers.h"

void testTP01ValidDecimal() { uint64_t v=0; TEST_ASSERT_TRUE(Time_ParsePhoneTimestamp(String("1767225600789"),v)); TEST_ASSERT_EQUAL_UINT64(1767225600789ULL,v); }
void testTP02Empty() { uint64_t v=123; TEST_ASSERT_FALSE(Time_ParsePhoneTimestamp(String(""),v)); TEST_ASSERT_EQUAL_UINT64(123,v); }
void testTP03Zero() { uint64_t v=0; TEST_ASSERT_TRUE(Time_ParsePhoneTimestamp(String("0"),v)); TEST_ASSERT_EQUAL_UINT64(0,v); }
void testTP04SingleDigit() { uint64_t v=0; TEST_ASSERT_TRUE(Time_ParsePhoneTimestamp(String("7"),v)); TEST_ASSERT_EQUAL_UINT64(7,v); }
void testTP05LeadingZeros() { uint64_t v=0; TEST_ASSERT_TRUE(Time_ParsePhoneTimestamp(String("000123"),v)); TEST_ASSERT_EQUAL_UINT64(123,v); }
void testTP06Negative() { uint64_t v=123; TEST_ASSERT_FALSE(Time_ParsePhoneTimestamp(String("-123"),v)); TEST_ASSERT_EQUAL_UINT64(123,v); }
void testTP07PositiveSign() { uint64_t v=123; TEST_ASSERT_FALSE(Time_ParsePhoneTimestamp(String("+123"),v)); TEST_ASSERT_EQUAL_UINT64(123,v); }
void testTP08LeadingWhitespace() { uint64_t v=123; TEST_ASSERT_FALSE(Time_ParsePhoneTimestamp(String(" 123"),v)); TEST_ASSERT_EQUAL_UINT64(123,v); }
void testTP09TrailingWhitespace() { uint64_t v=123; TEST_ASSERT_FALSE(Time_ParsePhoneTimestamp(String("123 "),v)); TEST_ASSERT_EQUAL_UINT64(123,v); }
void testTP10EmbeddedWhitespace() { uint64_t v=123; TEST_ASSERT_FALSE(Time_ParsePhoneTimestamp(String("12 3"),v)); TEST_ASSERT_EQUAL_UINT64(123,v); }
void testTP11Alphabetical() { uint64_t v=123; TEST_ASSERT_FALSE(Time_ParsePhoneTimestamp(String("abc"),v)); TEST_ASSERT_EQUAL_UINT64(123,v); }
void testTP12Mixed() { uint64_t v=123; TEST_ASSERT_FALSE(Time_ParsePhoneTimestamp(String("123abc"),v)); TEST_ASSERT_EQUAL_UINT64(123,v); }
void testTP13Decimal() { uint64_t v=123; TEST_ASSERT_FALSE(Time_ParsePhoneTimestamp(String("123.45"),v)); TEST_ASSERT_EQUAL_UINT64(123,v); }
void testTP14Scientific() { uint64_t v=123; TEST_ASSERT_FALSE(Time_ParsePhoneTimestamp(String("1e3"),v)); TEST_ASSERT_EQUAL_UINT64(123,v); }
void testTP15SpecialCharacters() { uint64_t v=123; TEST_ASSERT_FALSE(Time_ParsePhoneTimestamp(String("123$"),v)); TEST_ASSERT_EQUAL_UINT64(123,v); }
void testTP16MaximumUint64() { uint64_t v=0; TEST_ASSERT_TRUE(Time_ParsePhoneTimestamp(String("18446744073709551615"),v)); TEST_ASSERT_EQUAL_UINT64(UINT64_MAX,v); }
void testTP17MaximumPlusOne() { uint64_t v=123; TEST_ASSERT_FALSE(Time_ParsePhoneTimestamp(String("18446744073709551616"),v)); TEST_ASSERT_EQUAL_UINT64(123,v); }
void testTP18ExtremelyLong() { uint64_t v=123; TEST_ASSERT_FALSE(Time_ParsePhoneTimestamp(String("999999999999999999999999999999999999999"),v)); TEST_ASSERT_EQUAL_UINT64(123,v); }
void testTP19OutputPreserved() { uint64_t v=987654321ULL; TEST_ASSERT_FALSE(Time_ParsePhoneTimestamp(String("12x"),v)); TEST_ASSERT_EQUAL_UINT64(987654321ULL,v); }
void testTP20WhitespaceControls() { uint64_t v=123; TEST_ASSERT_FALSE(Time_ParsePhoneTimestamp(String("123\n"),v)); TEST_ASSERT_FALSE(Time_ParsePhoneTimestamp(String("123\t"),v)); TEST_ASSERT_EQUAL_UINT64(123,v); }
