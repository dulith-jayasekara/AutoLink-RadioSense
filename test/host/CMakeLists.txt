cmake_minimum_required(VERSION 3.16)
project(AutoLinkRadioSenseHostTests LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

get_filename_component(REPOSITORY_ROOT "${CMAKE_CURRENT_SOURCE_DIR}/../.." ABSOLUTE)
set(SCF_SOURCE_DIR "${REPOSITORY_ROOT}/src/Store Carry Forward")

set(SCF_HOST_SOURCES
    "${SCF_SOURCE_DIR}/SCF_Buffer.cpp"
    "${SCF_SOURCE_DIR}/SCF_Codec.cpp"
    "${SCF_SOURCE_DIR}/SCF_DuplicateTracker.cpp"
    "${SCF_SOURCE_DIR}/SCF_Message.cpp"
    "${SCF_SOURCE_DIR}/SCF_Radio_Adapter.cpp"
    "${SCF_SOURCE_DIR}/SCF_Reliability.cpp"
    "${SCF_SOURCE_DIR}/SCF_Scheduler.cpp"
    "${CMAKE_CURRENT_SOURCE_DIR}/../unit/scf/SCF_Simulation.cpp"
)

add_library(scf_host_core STATIC ${SCF_HOST_SOURCES})

function(add_host_test name source)
    add_executable(${name} "${source}")
    target_link_libraries(${name} PRIVATE scf_host_core)
    add_test(NAME ${name} COMMAND ${name})
endfunction()

enable_testing()

add_executable(hazard_memory_test
    "${CMAKE_CURRENT_SOURCE_DIR}/hazard_memory_test.cpp"
    "${REPOSITORY_ROOT}/src/Hazard Memory Network/Hazard_Record.cpp"
    "${REPOSITORY_ROOT}/src/Hazard Memory Network/Hazard_Repository.cpp"
)
add_test(NAME hazard_memory_test COMMAND hazard_memory_test)

add_host_test(scf_test "${CMAKE_CURRENT_SOURCE_DIR}/../unit/scf/scf_test.cpp")
add_host_test(scf_codec_test "${CMAKE_CURRENT_SOURCE_DIR}/../unit/scf/scf_codec_test.cpp")
add_host_test(scf_radio_adapter_test "${CMAKE_CURRENT_SOURCE_DIR}/../unit/scf/scf_radio_adapter_test.cpp")
add_host_test(scf_reliability_test "${CMAKE_CURRENT_SOURCE_DIR}/../unit/scf/scf_reliability_test.cpp")
add_host_test(scf_scheduler_test "${CMAKE_CURRENT_SOURCE_DIR}/../unit/scf/scf_scheduler_test.cpp")
add_host_test(scf_simulation_test "${CMAKE_CURRENT_SOURCE_DIR}/../unit/scf/scf_simulation_test.cpp")

add_executable(scf_demo_runner
    "${CMAKE_CURRENT_SOURCE_DIR}/../unit/scf/demo/demo_runner.cpp"
)
target_link_libraries(scf_demo_runner PRIVATE scf_host_core)
