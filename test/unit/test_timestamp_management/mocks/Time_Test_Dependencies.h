/**
 * @file Time_Test_Dependencies.h
 * @brief Unit-test controls for millis() and settimeofday().
 */

#ifndef TIME_TEST_DEPENDENCIES_H
#define TIME_TEST_DEPENDENCIES_H

#include <Arduino.h>
#include <sys/time.h>

void Time_TestResetDependencies();
void Time_TestSetMillis(uint32_t milliseconds);
void Time_TestAdvanceMillis(uint32_t milliseconds);

void Time_TestSetSettimeofdaySuccess(bool successful);
uint32_t Time_TestGetSettimeofdayCallCount();
time_t Time_TestGetRecordedSeconds();
suseconds_t Time_TestGetRecordedMicroseconds();

#endif
