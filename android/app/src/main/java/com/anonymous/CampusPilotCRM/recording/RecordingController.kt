package com.anonymous.CampusPilotCRM.recording
import android.util.Log
import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.media.MediaRecorder
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.File
import java.time.Instant
import java.util.UUID

object RecordingController {

    private const val EVENT_STARTED =
        "recording-started"

    private const val EVENT_STOPPED =
        "recording-stopped"

    private const val EVENT_ERROR =
        "recording-error"

    private var appContext: Context? = null

    private var mediaRecorder: MediaRecorder? = null

    private var temporaryFile: File? = null

    private var recordingId: String? = null

    private var phoneNumber: String = ""

    private var callType: String = "unknown"

    private var startTimeMillis: Long = 0L

    private var capturePath: String = "none"

    private var storageScope: String = "public"

    private val lock = Any()

    fun initialize(
        context: Context,
    ) {
        synchronized(lock) {
            appContext =
                context.applicationContext
        }
    }

    fun isRecording(): Boolean {
        synchronized(lock) {
            return mediaRecorder != null
        }
    }

    fun currentCapturePath(): String {
        synchronized(lock) {
            return capturePath
        }
    }

    fun startRecording(
        context: Context,
        phone: String,
        callTypeValue: String,
    ): Boolean {

        synchronized(lock) {

            if (mediaRecorder != null) {
                return false
            }

            if (
                ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.RECORD_AUDIO,
                ) != PackageManager.PERMISSION_GRANTED
            ) {
                emitError(
                    "RECORD_AUDIO permission is not granted.",
                )

                return false
            }

            appContext =
                context.applicationContext

            recordingId =
                UUID.randomUUID().toString()

            phoneNumber = phone

            callType =
                callTypeValue

            startTimeMillis =
                System.currentTimeMillis()

            val storage =
                RecordingStorage(
                    context.applicationContext,
                )

            storageScope =
                storage.currentStorageScope()

            temporaryFile =
                storage.createRecordingFile(
                    phone = phone,
                    timestamp = startTimeMillis,
                    storageScope = storageScope,
                )

            val recorder =
                MediaRecorder()

            try {

                /*
                 * Phase 1:
                 * Direct call-audio capture only.
                 *
                 * Speaker/MIC fallback will be added
                 * in the fallback phase.
                 */
                recorder.setAudioSource(
                    MediaRecorder.AudioSource.VOICE_CALL,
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

                val outputFile =
                    temporaryFile
                        ?: throw IllegalStateException(
                            "Recording file was not created.",
                        )

                recorder.setOutputFile(
                    outputFile.absolutePath,
                )

                recorder.prepare()

                recorder.start()

                mediaRecorder =
                    recorder

                capturePath =
                    "direct-call"

                emitStarted()

                return true

            } catch (error: Exception) {

    Log.e(
        "RecordingController",
        "START RECORDING FAILED",
        error,
    )

    Log.e(
        "RecordingController",
        "storageScope=$storageScope " +
            "phone=$phoneNumber " +
            "callType=$callType",
    )

    temporaryFile?.let {
        Log.e(
            "RecordingController",
            "temporaryFile=${it.absolutePath}",
        )
    }

    cleanupRecorder()

    temporaryFile?.delete()

                temporaryFile = null

                capturePath = "none"

                emitError(
                    error.message
                        ?: "Unable to start call recording.",
                )

                resetState()

                return false
            }
        }
    }

    fun stopRecording(
        context: Context,
    ): Boolean {

        synchronized(lock) {

            val recorder =
                mediaRecorder
                    ?: return false

            val file =
                temporaryFile
                    ?: return false

            val currentRecordingId =
                recordingId
                    ?: UUID.randomUUID().toString()

            val startedAt =
                startTimeMillis

            val stoppedAt =
                System.currentTimeMillis()

            try {

                recorder.stop()

            } catch (error: Exception) {

                cleanupRecorder()

                file.delete()

                emitError(
                    error.message
                        ?: "Unable to stop call recording.",
                )

                resetState()

                return false
            }

            cleanupRecorder()

            try {

                if (
                    !file.exists() ||
                    file.length() == 0L
                ) {

                    file.delete()

                    emitError(
                        "Recording file is empty.",
                    )

                    resetState()

                    return false
                }

                val duration =
                    (
                        stoppedAt -
                            startedAt
                        )
                        .coerceAtLeast(0L)

                val metadata =
                    RecordingMetadata(
                        id =
                            currentRecordingId,

                        phone =
                            phoneNumber,

                        filePath =
                            file.absolutePath,

                        startTime =
                            startedAt,

                        endTime =
                            stoppedAt,

                        duration =
                            duration,

                        capturePath =
                            capturePath,

                        status =
                            "pending",

                        storageScope =
                            storageScope,
                    )

                val storage =
                    RecordingStorage(
                        context.applicationContext,
                    )

                val encryption =
                    RecordingEncryption()

                val encryptedFile =
                    storage.encryptAndFinalize(
                        source = file,
                        metadata = metadata,
                        encryption = encryption,
                    )

                emitStopped(
                    metadata.copy(
                        filePath =
                            encryptedFile.absolutePath,
                    ),
                )

                resetState()

                return true

            } catch (error: Exception) {

                /*
                 * If encryption fails, do not silently
                 * discard the recording.
                 */
                emitError(
                    error.message
                        ?: "Unable to finalize recording.",
                )

                resetState()

                return false
            }
        }
    }

    fun stopIfRecording(
        context: Context,
    ) {

        if (isRecording()) {
            stopRecording(
                context,
            )
        }
    }

    private fun cleanupRecorder() {

        mediaRecorder?.let { recorder ->

            try {
                recorder.reset()
            } catch (_: Exception) {
            }

            try {
                recorder.release()
            } catch (_: Exception) {
            }
        }

        mediaRecorder = null
    }

    private fun resetState() {

        recordingId = null

        phoneNumber = ""

        callType = "unknown"

        startTimeMillis = 0L

        capturePath = "none"

        storageScope = "public"

        temporaryFile = null
    }

    private fun emitStarted() {

        val context =
            currentReactContext()
                ?: return

        val id =
            recordingId
                ?: return

        val recording =
            Arguments.createMap().apply {

                putString(
                    "id",
                    id,
                )

                putString(
                    "phone",
                    phoneNumber,
                )

                putString(
                    "filePath",
                    temporaryFile?.absolutePath,
                )

                putString(
                    "startTime",
                    Instant
                        .ofEpochMilli(
                            startTimeMillis,
                        )
                        .toString(),
                )

                putString(
                    "capturePath",
                    capturePath,
                )

                putString(
                    "storageScope",
                    storageScope,
                )

                putString(
                    "status",
                    "recording",
                )
            }

        val event =
            Arguments.createMap().apply {

                putString(
                    "type",
                    "recording-started",
                )

                putMap(
                    "recording",
                    recording,
                )
            }

        sendEvent(
            context,
            EVENT_STARTED,
            event,
        )
    }

    private fun emitStopped(
        metadata: RecordingMetadata,
    ) {

        val context =
            currentReactContext()
                ?: return

        val recording =
            Arguments.createMap().apply {

                putString(
                    "id",
                    metadata.id,
                )

                putString(
                    "phone",
                    metadata.phone,
                )

                putString(
                    "filePath",
                    metadata.filePath,
                )

                putString(
                    "startTime",
                    Instant
                        .ofEpochMilli(
                            metadata.startTime,
                        )
                        .toString(),
                )

                metadata.endTime?.let {
                    putString(
                        "endTime",
                        Instant
                            .ofEpochMilli(it)
                            .toString(),
                    )
                }

                metadata.duration?.let {
                    putDouble(
                        "duration",
                        it.toDouble(),
                    )
                }

                putString(
                    "capturePath",
                    metadata.capturePath,
                )

                putString(
                    "storageScope",
                    metadata.storageScope,
                )

                putString(
                    "status",
                    "pending",
                )
            }

        val event =
            Arguments.createMap().apply {

                putString(
                    "type",
                    "recording-stopped",
                )

                putMap(
                    "recording",
                    recording,
                )
            }

        sendEvent(
            context,
            EVENT_STOPPED,
            event,
        )
    }

    private fun emitError(
        message: String,
    ) {

        val context =
            currentReactContext()
                ?: return

        val event =
            Arguments.createMap().apply {

                putString(
                    "type",
                    "recording-error",
                )

                putString(
                    "message",
                    message,
                )

                putString(
                    "capturePath",
                    capturePath,
                )

                putString(
                    "storageScope",
                    storageScope,
                )
            }

        sendEvent(
            context,
            EVENT_ERROR,
            event,
        )
    }

    private fun sendEvent(
        reactContext: ReactContext,
        eventName: String,
        event: com.facebook.react.bridge.WritableMap,
    ) {

        reactContext
            .getJSModule(
                DeviceEventManagerModule
                    .RCTDeviceEventEmitter::class.java,
            )
            .emit(
                eventName,
                event,
            )
    }

    private fun currentReactContext():
        ReactContext? {

        val application =
            appContext?.applicationContext
                as? com.facebook.react.ReactApplication
                ?: return null

        return application
            .reactHost
            ?.currentReactContext
    }
}