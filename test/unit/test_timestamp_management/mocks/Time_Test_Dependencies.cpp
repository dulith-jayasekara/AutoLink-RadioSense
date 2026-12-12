/**
 * @file Time_Test_Dependencies.cpp
 * @brief Deterministic ESP32 clock dependency implementations for Unity tests.
 */

#include "Time_Test_Dependencies.h"

namespace
{
    uint32_t simulatedMillis = 0;
    bool settimeofdaySucceeds = true;
    uint32_t settimeofdayCallCount = 0;
    time_t recordedSeconds = 0;
    suseconds_t recordedMicroseconds = 0;
}

extern "C" unsigned long __wrap_millis()
{
    return simulatedMillis;
}

extern "C" int __wrap_settimeofday(const timeval *newTime, const timezone *tz)
{
    (void)tz;
    ++settimeofdayCallCount;
    if (newTime != nullptr)
    {
        recordedSeconds = newTime->tv_sec;
        recordedMicroseconds = newTime->tv_usec;
    }
    return settimeofdaySucceeds ? 0 : -1;
}

void Time_TestResetDependencies()
{
    simulatedMillis = 0;
    settimeofdaySucceeds = true;
    settimeofdayCallCount = 0;
    recordedSeconds = 0;
    recordedMicroseconds = 0;
}

void Time_TestSetMillis(uint32_t milliseconds)
{
    simulatedMillis = milliseconds;
}

void Time_TestAdvanceMillis(uint32_t milliseconds)
{
    simulatedMillis += milliseconds;
}

void Time_TestSetSettimeofdaySuccess(bool successful)
{
    settimeofdaySucceeds = successful;
}

uint32_t Time_TestGetSettimeofdayCallCount()
{
    return settimeofdayCallCount;
}

time_t Time_TestGetRecordedSeconds()
{
    return recordedSeconds;
}

suseconds_t Time_TestGetRecordedMicroseconds()
{
    return recordedMicroseconds;
}
