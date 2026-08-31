package com.anonymous.CampusPilotCRM.recording

data class RecordingMetadata(
    val id: String,
    val phone: String,
    val filePath: String,
    val startTime: Long,
    val endTime: Long?,
    val duration: Long?,
    val capturePath: String,
    val status: String,

    /*
     * Storage location selected when the call started.
     *
     * private = app-private internal storage
     * public  = existing shared recording/call storage
     */
    val storageScope: String = "public",
)