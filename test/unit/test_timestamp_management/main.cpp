/**
 * @file main.cpp
 * @brief Unity entry point for the Timestamp Management unit test suite.
 */

#include "test_time_helpers.h"

// Timestamp parsing TP-01 to TP-20
void testTP01ValidDecimal(); void testTP02Empty(); void testTP03Zero(); void testTP04SingleDigit();
void testTP05LeadingZeros(); void testTP06Negative(); void testTP07PositiveSign(); void testTP08LeadingWhitespace();
void testTP09TrailingWhitespace(); void testTP10EmbeddedWhitespace(); void testTP11Alphabetical(); void testTP12Mixed();
void testTP13Decimal(); void testTP14Scientific(); void testTP15SpecialCharacters(); void testTP16MaximumUint64();
void testTP17MaximumPlusOne(); void testTP18ExtremelyLong(); void testTP19OutputPreserved(); void testTP20WhitespaceControls();

// Timestamp validation TV-01 to TV-10
void testTV01ValidWithinRange(); void testTV02ExactMinimum(); void testTV03ExactMaximum(); void testTV04BelowMinimum();
void testTV05AboveMinimum(); void testTV06BelowMaximum(); void testTV07AboveMaximum(); void testTV08Zero();
void testTV09UnixSeconds(); void testTV10MaximumUint64();

// Initialization TI-01 to TI-08
void testTI01InitialUnsynchronized(); void testTI02SecondsAfterInitialization(); void testTI03MillisecondsAfterInitialization();
void testTI04SuccessfulSyncStatus(); void testTI05InitializationClearsSync(); void testTI06ResetTimestampUnavailable();
void testTI07RepeatedInitialization(); void testTI08SyncAfterReinitialization();

// Synchronization TS-01 to TS-18
void testTS01ValidSync(); void testTS02MinimumSync(); void testTS03MaximumSync(); void testTS04BelowRange();
void testTS05AboveRange(); void testTS06ZeroSync(); void testTS07WholeSecondArgument(); void testTS08FractionalArgument();
void testTS09ZeroRemainder(); void testTS10MaximumRemainder(); void testTS11FailedClockUpdate(); void testTS12InvalidFirstSync();
void testTS13RepeatedValidSync(); void testTS14InvalidResyncPreservesState(); void testTS15FailedResyncPreservesState();
void testTS16EarlierResyncAccepted(); void testTS17LaterResyncAccepted(); void testTS18InvalidSyncNoClockCall();

// Retrieval TR-01 to TR-12
void testTR01UnsynchronizedSeconds(); void testTR02UnsynchronizedMillis(); void testTR03UnsynchronizedOutputPreserved();
void testTR04ImmediateSeconds(); void testTR05ImmediateMillis(); void testTR06FractionalSecondsOmitRemainder();
void testTR07FractionalMillisPreserved(); void testTR08RepeatedWithoutElapsedTime(); void testTR09SecondsAfterElapsed();
void testTR10MillisAfterElapsed(); void testTR11BothGettersConsistent(); void testTR12GetterAfterResync();

// Accumulation TA-01 to TA-16
void testTA01ZeroElapsed(); void testTA02OneMsElapsed(); void testTA03NineHundred99Elapsed();
void testTA04Exactly1000Elapsed(); void testTA05MoreThan1000Elapsed(); void testTA06FractionalCarry();
void testTA07RepeatedSubSecondRetrieval(); void testTA08MultipleSeconds(); void testTA09LongIntervalOneCycle();
void testTA10RepeatedSecondsPreserveFraction(); void testTA11RepeatedMillisNoLoss(); void testTA12AlternatingGetters();
void testTA13NoDoubleCounting(); void testTA14AdvanceAfterResync(); void testTA15NeverMovesBackward(); void testTA16WallClockIndependent();

// Boundary TB-01 to TB-13
void testTB01ApproachingUint32Max(); void testTB02RolloverElapsed(); void testTB03FractionAcrossRollover();
void testTB04MultipleAroundRollover(); void testTB05SecondsAcrossRollover(); void testTB06MillisAcrossRollover();
void testTB07MaxUnixSeconds(); void testTB08MaxSecondsFraction(); void testTB09BeyondMaxUnixSeconds();
void testTB10MillisBeyondMaxSeconds(); void testTB11OverflowOutputPreserved(); void testTB12ResyncAfterOverflow();
void testTB13ClockContinuesPastPhoneMax();

void setUp()
{
    Time_TestResetDependencies();
    Time_TestSetMillis(0);
    Time_Initialization();
}

void tearDown()
{
}

void setup()
{
    Serial.begin(115200);
    delay(100);
    UNITY_BEGIN();

#define RUN_TIME_TEST(function) RUN_TEST(function)

    RUN_TIME_TEST(testTP01ValidDecimal); RUN_TIME_TEST(testTP02Empty); RUN_TIME_TEST(testTP03Zero); RUN_TIME_TEST(testTP04SingleDigit);
    RUN_TIME_TEST(testTP05LeadingZeros); RUN_TIME_TEST(testTP06Negative); RUN_TIME_TEST(testTP07PositiveSign); RUN_TIME_TEST(testTP08LeadingWhitespace);
    RUN_TIME_TEST(testTP09TrailingWhitespace); RUN_TIME_TEST(testTP10EmbeddedWhitespace); RUN_TIME_TEST(testTP11Alphabetical); RUN_TIME_TEST(testTP12Mixed);
    RUN_TIME_TEST(testTP13Decimal); RUN_TIME_TEST(testTP14Scientific); RUN_TIME_TEST(testTP15SpecialCharacters); RUN_TIME_TEST(testTP16MaximumUint64);
    RUN_TIME_TEST(testTP17MaximumPlusOne); RUN_TIME_TEST(testTP18ExtremelyLong); RUN_TIME_TEST(testTP19OutputPreserved); RUN_TIME_TEST(testTP20WhitespaceControls);

    RUN_TIME_TEST(testTV01ValidWithinRange); RUN_TIME_TEST(testTV02ExactMinimum); RUN_TIME_TEST(testTV03ExactMaximum); RUN_TIME_TEST(testTV04BelowMinimum);
    RUN_TIME_TEST(testTV05AboveMinimum); RUN_TIME_TEST(testTV06BelowMaximum); RUN_TIME_TEST(testTV07AboveMaximum); RUN_TIME_TEST(testTV08Zero);
    RUN_TIME_TEST(testTV09UnixSeconds); RUN_TIME_TEST(testTV10MaximumUint64);

    RUN_TIME_TEST(testTI01InitialUnsynchronized); RUN_TIME_TEST(testTI02SecondsAfterInitialization); RUN_TIME_TEST(testTI03MillisecondsAfterInitialization);
    RUN_TIME_TEST(testTI04SuccessfulSyncStatus); RUN_TIME_TEST(testTI05InitializationClearsSync); RUN_TIME_TEST(testTI06ResetTimestampUnavailable);
    RUN_TIME_TEST(testTI07RepeatedInitialization); RUN_TIME_TEST(testTI08SyncAfterReinitialization);

    RUN_TIME_TEST(testTS01ValidSync); RUN_TIME_TEST(testTS02MinimumSync); RUN_TIME_TEST(testTS03MaximumSync); RUN_TIME_TEST(testTS04BelowRange);
    RUN_TIME_TEST(testTS05AboveRange); RUN_TIME_TEST(testTS06ZeroSync); RUN_TIME_TEST(testTS07WholeSecondArgument); RUN_TIME_TEST(testTS08FractionalArgument);
    RUN_TIME_TEST(testTS09ZeroRemainder); RUN_TIME_TEST(testTS10MaximumRemainder); RUN_TIME_TEST(testTS11FailedClockUpdate); RUN_TIME_TEST(testTS12InvalidFirstSync);
    RUN_TIME_TEST(testTS13RepeatedValidSync); RUN_TIME_TEST(testTS14InvalidResyncPreservesState); RUN_TIME_TEST(testTS15FailedResyncPreservesState);
    RUN_TIME_TEST(testTS16EarlierResyncAccepted); RUN_TIME_TEST(testTS17LaterResyncAccepted); RUN_TIME_TEST(testTS18InvalidSyncNoClockCall);

    RUN_TIME_TEST(testTR01UnsynchronizedSeconds); RUN_TIME_TEST(testTR02UnsynchronizedMillis); RUN_TIME_TEST(testTR03UnsynchronizedOutputPreserved);
    RUN_TIME_TEST(testTR04ImmediateSeconds); RUN_TIME_TEST(testTR05ImmediateMillis); RUN_TIME_TEST(testTR06FractionalSecondsOmitRemainder);
    RUN_TIME_TEST(testTR07FractionalMillisPreserved); RUN_TIME_TEST(testTR08RepeatedWithoutElapsedTime); RUN_TIME_TEST(testTR09SecondsAfterElapsed);
    RUN_TIME_TEST(testTR10MillisAfterElapsed); RUN_TIME_TEST(testTR11BothGettersConsistent); RUN_TIME_TEST(testTR12GetterAfterResync);

    RUN_TIME_TEST(testTA01ZeroElapsed); RUN_TIME_TEST(testTA02OneMsElapsed); RUN_TIME_TEST(testTA03NineHundred99Elapsed);
    RUN_TIME_TEST(testTA04Exactly1000Elapsed); RUN_TIME_TEST(testTA05MoreThan1000Elapsed); RUN_TIME_TEST(testTA06FractionalCarry);
    RUN_TIME_TEST(testTA07RepeatedSubSecondRetrieval); RUN_TIME_TEST(testTA08MultipleSeconds); RUN_TIME_TEST(testTA09LongIntervalOneCycle);
    RUN_TIME_TEST(testTA10RepeatedSecondsPreserveFraction); RUN_TIME_TEST(testTA11RepeatedMillisNoLoss); RUN_TIME_TEST(testTA12AlternatingGetters);
    RUN_TIME_TEST(testTA13NoDoubleCounting); RUN_TIME_TEST(testTA14AdvanceAfterResync); RUN_TIME_TEST(testTA15NeverMovesBackward); RUN_TIME_TEST(testTA16WallClockIndependent);

    RUN_TIME_TEST(testTB01ApproachingUint32Max); RUN_TIME_TEST(testTB02RolloverElapsed); RUN_TIME_TEST(testTB03FractionAcrossRollover);
    RUN_TIME_TEST(testTB04MultipleAroundRollover); RUN_TIME_TEST(testTB05SecondsAcrossRollover); RUN_TIME_TEST(testTB06MillisAcrossRollover);
    RUN_TIME_TEST(testTB07MaxUnixSeconds); RUN_TIME_TEST(testTB08MaxSecondsFraction); RUN_TIME_TEST(testTB09BeyondMaxUnixSeconds);
    RUN_TIME_TEST(testTB10MillisBeyondMaxSeconds); RUN_TIME_TEST(testTB11OverflowOutputPreserved); RUN_TIME_TEST(testTB12ResyncAfterOverflow);
    RUN_TIME_TEST(testTB13ClockContinuesPastPhoneMax);

    UNITY_END();
}

void loop()
{
}
