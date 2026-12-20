/**
 * @file test_time_helpers.h
 * @brief Shared declarations and constants for Timestamp Management Unity tests.
 */

#ifndef TEST_TIME_HELPERS_H
#define TEST_TIME_HELPERS_H

#include <unity.h>

#include "../../../src/Core/Timestamp Management/Time_Manager.h"
#include "mocks/Time_Test_Dependencies.h"

constexpr uint64_t TEST_MIN_TIMESTAMP_MS = 1577836800000ULL;
constexpr uint64_t TEST_MAX_TIMESTAMP_MS = 4102444800000ULL;
constexpr uint64_t TEST_VALID_TIMESTAMP_MS = 1767225600789ULL;

#endif
