package com.anonymous.CampusPilotCRM.recording

import android.Manifest
import android.content.pm.PackageManager
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaRecorder
import android.os.Environment
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.File
import java.util.concurrent.Executors
import kotlin.math.abs

class CallRecordingModule(
    reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(
    reactContext,
) {
    @ReactMethod
fun setUserAuthenticated(
    authenticated: Boolean,
    promise: Promise,
) {

    try {

        recordingStorage
            .setUserAuthenticated(
                authenticated,
            )

        promise.resolve(true)

    } catch (error: Exception) {

        promise.reject(
            "RECORDING_AUTH_STATE_ERROR",
            error.message,
            error,
        )
    }
}

@ReactMethod
fun isUserAuthenticated(
    promise: Promise,
) {

    try {

        promise.resolve(
            recordingStorage
                .isUserAuthenticated(),
        )

    } catch (error: Exception) {

        promise.reject(
            "RECORDING_AUTH_STATE_ERROR",
            error.message,
            error,
        )
    }
}

@ReactMethod
fun getCurrentRecordingDirectory(
    promise: Promise,
) {

    try {

        promise.resolve(
            recordingStorage
                .currentRecordingDirectoryPath(),
        )

    } catch (error: Exception) {

        promise.reject(
            "RECORDING_STORAGE_PATH_ERROR",
            error.message,
            error,
        )
    }
}
@ReactMethod
fun initializeRecordingStorage(
    promise: Promise,
) {
    try {
        recordingStorage.initializeStorage()

        promise.resolve(true)
    } catch (error: Exception) {
        promise.reject(
            "RECORDING_STORAGE_INIT_ERROR",
            error.message,
            error,
        )
    }
}

    companion object {

        private const val MODULE_NAME =
            "CallRecordingModule"

        private const val PREFS_NAME =
            "campuspilot_recording_capability"

        private const val PREF_CAPABLE =
            "call_audio_capture_capable"

        private const val PREF_SOURCE =
            "call_audio_capture_source"

        private const val TEST_DURATION_MS =
            1500L

        private const val SIGNAL_THRESHOLD =
            180.0
    }

    private val executor =
        Executors.newSingleThreadExecutor()

    private val preferences =
        reactContext.getSharedPreferences(
            PREFS_NAME,
            0,
        )

    private val recordingStorage =
        RecordingStorage(
            reactApplicationContext,
        )

    init {
        RecordingController.initialize(
            reactApplicationContext,
        )
    }

    override fun getName(): String =
        MODULE_NAME

    @ReactMethod
    fun canCaptureCallAudio(
        promise: Promise,
    ) {

        executor.execute {

            try {

                val cached =
                    getCachedCapability()

                if (cached != null) {
                    promise.resolve(cached)
                    return@execute
                }

                if (
                    ContextCompat.checkSelfPermission(
                        reactApplicationContext,
                        Manifest.permission.RECORD_AUDIO,
                    ) != PackageManager.PERMISSION_GRANTED
                ) {
                    promise.resolve(false)
                    return@execute
                }

                val result =
                    detectCallAudioCapability()

                preferences
                    .edit()
                    .putBoolean(
                        PREF_CAPABLE,
                        result,
                    )
                    .apply()

                promise.resolve(result)

            } catch (error: Exception) {

                promise.reject(
                    "CALL_AUDIO_CAPABILITY_ERROR",
                    error.message,
                    error,
                )
            }
        }
    }

    @ReactMethod
    fun startRecording(
        phone: String,
        callType: String,
        promise: Promise,
    ) {

        try {

            val started =
                RecordingController.startRecording(
                    context =
                        reactApplicationContext,
                    phone = phone,
                    callTypeValue = callType,
                )

            if (started) {
                promise.resolve(true)
            } else {
                promise.resolve(false)
            }

        } catch (error: Exception) {

            promise.reject(
                "RECORDING_START_ERROR",
                error.message,
                error,
            )
        }
    }

    @ReactMethod
    fun stopRecording(
        promise: Promise,
    ) {

        try {

            val stopped =
                RecordingController.stopRecording(
                    reactApplicationContext,
                )

            promise.resolve(stopped)

        } catch (error: Exception) {

            promise.reject(
                "RECORDING_STOP_ERROR",
                error.message,
                error,
            )
        }
    }

    @ReactMethod
    fun isRecording(
        promise: Promise,
    ) {

        promise.resolve(
            RecordingController.isRecording(),
        )
    }

    @ReactMethod
    fun getCurrentCapturePath(
        promise: Promise,
    ) {

        promise.resolve(
            RecordingController.currentCapturePath(),
        )
    }

    @ReactMethod
    fun getPendingRecordings(
        promise: Promise,
    ) {

        try {

            val recordings =
                recordingStorage.listRecordingFiles()

            val result =
                Arguments.createArray()

            recordings.forEach { file ->

                val metadata =
                    recordingStorage.readMetadata(
                        file,
                    )

                if (metadata == null) {
                    return@forEach
                }

                val item =
                    Arguments.createMap()

                item.putString(
                    "id",
                    metadata.id,
                )

                item.putString(
                    "phone",
                    metadata.phone,
                )

                item.putString(
                    "filePath",
                    file.absolutePath,
                )

                item.putString(
                    "startTime",
                    java.time.Instant
                        .ofEpochMilli(
                            metadata.startTime,
                        )
                        .toString(),
                )

                metadata.endTime?.let {

                    item.putString(
                        "endTime",
                        java.time.Instant
                            .ofEpochMilli(it)
                            .toString(),
                    )
                }

                metadata.duration?.let {

                    item.putDouble(
                        "duration",
                        it.toDouble(),
                    )
                }

               item.putString(
                 "capturePath",
                metadata.capturePath,
                )
                item.putString(
                "storageScope",
                metadata.storageScope,
                )

                item.putString(
                "status",
                "pending",
                )
                result.pushMap(
                    item,
                )
            }

            promise.resolve(result)

        } catch (error: Exception) {

            promise.reject(
                "RECORDING_STORAGE_ERROR",
                error.message,
                error,
            )
        }
    }

    private fun getCachedCapability(): Boolean? {

        if (
            !preferences.contains(
                PREF_CAPABLE,
            )
        ) {
            return null
        }

        return preferences.getBoolean(
            PREF_CAPABLE,
            false,
        )
    }

    private fun detectCallAudioCapability(): Boolean {

        val sources =
            listOf(
                MediaRecorder.AudioSource.VOICE_CALL,
                MediaRecorder.AudioSource.VOICE_DOWNLINK,
            )

        for (source in sources) {

            val result =
                testAudioSource(source)

            if (result) {

                preferences
                    .edit()
                    .putString(
                        PREF_SOURCE,
                        sourceName(source),
                    )
                    .apply()

                return true
            }
        }

        return false
    }

    private fun testAudioSource(
        audioSource: Int,
    ): Boolean {

        val directory =
            reactApplicationContext
                .getExternalFilesDir(
                    Environment.DIRECTORY_MUSIC,
                )
                ?: reactApplicationContext.filesDir

        val testFile =
            File(
                directory,
                "recording_capability_test.m4a",
            )

        if (testFile.exists()) {
            testFile.delete()
        }

        val recorder =
            MediaRecorder()

        return try {

            recorder.setAudioSource(
                audioSource,
            )

            recorder.setOutputFormat(
                MediaRecorder.OutputFormat.MPEG_4,
            )

            recorder.setAudioEncoder(
                MediaRecorder.AudioEncoder.AAC,
            )

            recorder.setAudioSamplingRate(
                44100,
            )

            recorder.setAudioEncodingBitRate(
                128000,
            )

            recorder.setOutputFile(
                testFile.absolutePath,
            )

            recorder.prepare()
            recorder.start()

            Thread.sleep(
                TEST_DURATION_MS,
            )

            recorder.stop()

            if (!testFile.exists()) {
                return false
            }

            hasNonSilentAudio(
                testFile,
            )

        } catch (_: Exception) {

            false

        } finally {

            try {
                recorder.reset()
            } catch (_: Exception) {
            }

            try {
                recorder.release()
            } catch (_: Exception) {
            }

            if (testFile.exists()) {
                testFile.delete()
            }
        }
    }

    private fun hasNonSilentAudio(
        file: File,
    ): Boolean {

        if (
            !file.exists() ||
            file.length() == 0L
        ) {
            return false
        }

        val extractor =
            MediaExtractor()

        return try {

            extractor.setDataSource(
                file.absolutePath,
            )

            val trackIndex =
                findAudioTrack(
                    extractor,
                )

            if (trackIndex < 0) {
                return false
            }

            extractor.selectTrack(
                trackIndex,
            )

            val format =
                extractor.getTrackFormat(
                    trackIndex,
                )

            decodeAndMeasureSignal(
                extractor,
                format,
            )

        } catch (_: Exception) {

            false

        } finally {

            extractor.release()
        }
    }

    private fun findAudioTrack(
        extractor: MediaExtractor,
    ): Int {

        for (
            index in 0 until extractor.trackCount
        ) {

            val format =
                extractor.getTrackFormat(
                    index,
                )

            val mime =
                format.getString(
                    MediaFormat.KEY_MIME,
                )

            if (
                mime?.startsWith(
                    "audio/",
                ) == true
            ) {
                return index
            }
        }

        return -1
    }

    private fun decodeAndMeasureSignal(
        extractor: MediaExtractor,
        format: MediaFormat,
    ): Boolean {

        val mime =
            format.getString(
                MediaFormat.KEY_MIME,
            )
                ?: return false

        val decoder =
            MediaCodec.createDecoderByType(
                mime,
            )

        var totalSamples = 0L
        var signalSum = 0.0

        try {

            decoder.configure(
                format,
                null,
                null,
                0,
            )

            decoder.start()

            val bufferInfo =
                MediaCodec.BufferInfo()

            var inputDone = false
            var outputDone = false

            while (
                !outputDone &&
                totalSamples < 200_000L
            ) {

                if (!inputDone) {

                    val inputIndex =
                        decoder.dequeueInputBuffer(
                            10_000,
                        )

                    if (inputIndex >= 0) {

                        val inputBuffer =
                            decoder.getInputBuffer(
                                inputIndex,
                            )

                        if (inputBuffer != null) {

                            inputBuffer.clear()

                            val sampleSize =
                                extractor.readSampleData(
                                    inputBuffer,
                                    0,
                                )

                            if (sampleSize < 0) {

                                decoder.queueInputBuffer(
                                    inputIndex,
                                    0,
                                    0,
                                    0,
                                    MediaCodec.BUFFER_FLAG_END_OF_STREAM,
                                )

                                inputDone = true

                            } else {

                                val presentationTime =
                                    extractor.sampleTime

                                decoder.queueInputBuffer(
                                    inputIndex,
                                    0,
                                    sampleSize,
                                    presentationTime,
                                    0,
                                )

                                extractor.advance()
                            }
                        }
                    }
                }

                val outputIndex =
                    decoder.dequeueOutputBuffer(
                        bufferInfo,
                        10_000,
                    )

                when {

                    outputIndex >= 0 -> {

                        val outputBuffer =
                            decoder.getOutputBuffer(
                                outputIndex,
                            )

                        if (
                            outputBuffer != null &&
                            bufferInfo.size > 0
                        ) {

                            outputBuffer.position(
                                bufferInfo.offset,
                            )

                            outputBuffer.limit(
                                bufferInfo.offset +
                                    bufferInfo.size,
                            )

                            while (
                                outputBuffer.hasRemaining() &&
                                totalSamples < 200_000L
                            ) {

                                val sample =
                                    outputBuffer.short

                                signalSum +=
                                    abs(
                                        sample.toDouble(),
                                    )

                                totalSamples++
                            }
                        }

                        decoder.releaseOutputBuffer(
                            outputIndex,
                            false,
                        )

                        if (
                            bufferInfo.flags and
                                MediaCodec.BUFFER_FLAG_END_OF_STREAM !=
                                0
                        ) {
                            outputDone = true
                        }
                    }

                    outputIndex ==
                        MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
                        // Ignore.
                    }
                }
            }

        } finally {

            try {
                decoder.stop()
            } catch (_: Exception) {
            }

            decoder.release()
        }

        if (totalSamples == 0L) {
            return false
        }

        val averageAmplitude =
            signalSum / totalSamples

        return averageAmplitude >=
            SIGNAL_THRESHOLD
    }

    private fun sourceName(
        source: Int,
    ): String {

        return when (source) {

            MediaRecorder.AudioSource.VOICE_CALL ->
                "VOICE_CALL"

            MediaRecorder.AudioSource.VOICE_DOWNLINK ->
                "VOICE_DOWNLINK"

            else ->
                "UNKNOWN"
        }
    }
}