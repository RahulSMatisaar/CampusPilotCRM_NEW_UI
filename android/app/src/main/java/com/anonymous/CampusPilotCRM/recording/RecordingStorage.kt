package com.anonymous.CampusPilotCRM.recording

import android.content.Context
import android.os.Environment
import com.google.gson.Gson
import java.io.File
import java.io.IOException

class RecordingStorage(
    private val context: Context,
) {

    companion object {

        private const val PREFS_NAME =
            "campuspilot_recording_storage"

        private const val PREF_USER_AUTHENTICATED =
            "user_authenticated"

        private const val PRIVATE_ROOT =
            "CampusPilotCRM"

        private const val PRIVATE_CALL =
            "recording/call"

        /*
         * This is the existing logged-out recording location.
         *
         * /storage/emulated/0/recording/call/
         */
        private const val PUBLIC_ROOT =
            "recording"

        private const val PUBLIC_CALL =
            "Record/Call"

        private const val METADATA_DIRECTORY =
            "metadata"

        private const val METADATA_EXTENSION =
            "json"
    }

    private val gson =
        Gson()

    private val preferences =
        context.getSharedPreferences(
            PREFS_NAME,
            Context.MODE_PRIVATE,
        )

    /*
     * ---------------------------------------------------------
     * Authentication state
     * ---------------------------------------------------------
     */

    fun setUserAuthenticated(
        authenticated: Boolean,
    ) {
        preferences
            .edit()
            .putBoolean(
                PREF_USER_AUTHENTICATED,
                authenticated,
            )
            .apply()
    }

    fun isUserAuthenticated(): Boolean {
        return preferences.getBoolean(
            PREF_USER_AUTHENTICATED,
            false,
        )
    }

    /*
     * ---------------------------------------------------------
     * Storage directories
     * ---------------------------------------------------------
     */

    private val privateCallDirectory: File
        get() =
            File(
                File(
                    context.filesDir,
                    PRIVATE_ROOT,
                ),
                PRIVATE_CALL,
            )

    private val privateMetadataDirectory: File
        get() =
            File(
                File(
                    context.filesDir,
                    PRIVATE_ROOT,
                ),
                METADATA_DIRECTORY,
            )

    private val publicCallDirectory: File
        get() =
            File(
                File(
                    Environment.getExternalStorageDirectory(),
                    PUBLIC_ROOT,
                ),
                PUBLIC_CALL,
            )

    private val publicMetadataDirectory: File
        get() =
            File(
                File(
                    Environment.getExternalStorageDirectory(),
                    PUBLIC_ROOT,
                ),
                METADATA_DIRECTORY,
            )

    private fun directoryFor(
        storageScope: String,
    ): File {

        return when (
            storageScope.lowercase()
        ) {

            "private" ->
                privateCallDirectory

            else ->
                publicCallDirectory
        }
    }

    private fun metadataDirectoryFor(
        storageScope: String,
    ): File {

        return when (
            storageScope.lowercase()
        ) {

            "private" ->
                privateMetadataDirectory

            else ->
                publicMetadataDirectory
        }
    }

   private fun ensureDirectory(
    directory: File,
): File {

    if (directory.exists()) {

        require(
            directory.isDirectory,
        ) {
            "Recording path is not a directory: " +
                directory.absolutePath
        }

        return directory
    }

    if (
        !directory.mkdirs() &&
        !directory.exists()
    ) {

        throw IOException(
            "Unable to create recording directory: " +
                directory.absolutePath,
        )
    }

    return directory
}

fun initializeStorage() {
    ensureDirectory(
        privateCallDirectory,
    )
}
    /*
     * Capture the current authentication state exactly once
     * when the recording starts.
     */
    fun currentStorageScope(): String {

        return if (
            isUserAuthenticated()
        ) {
            "private"
        } else {
            "public"
        }
    }

    /*
     * ---------------------------------------------------------
     * Recording file
     * ---------------------------------------------------------
     */

    fun createRecordingFile(
        phone: String,
        timestamp: Long,
    ): File {

        val storageScope =
            currentStorageScope()

        return createRecordingFile(
            phone = phone,
            timestamp = timestamp,
            storageScope = storageScope,
        )
    }

    fun createRecordingFile(
        phone: String,
        timestamp: Long,
        storageScope: String,
    ): File {

        val directory =
            ensureDirectory(
                directoryFor(
                    storageScope,
                ),
            )

        return File(
            directory,
            "${sanitizePhone(phone)}_${timestamp}.m4a",
        )
    }

    /*
     * ---------------------------------------------------------
     * Encryption/finalization
     * ---------------------------------------------------------
     */

    fun encryptAndFinalize(
        source: File,
        metadata: RecordingMetadata,
        encryption: RecordingEncryption,
    ): File {

        require(source.exists()) {
            "Source recording does not exist: " +
                source.absolutePath
        }

        val storageScope =
            normalizeStorageScope(
                metadata.storageScope,
            )

        val targetDirectory =
            ensureDirectory(
                directoryFor(
                    storageScope,
                ),
            )

        val encryptedFile =
            File(
                targetDirectory,
                "${sanitizePhone(metadata.phone)}_" +
                    "${metadata.startTime}.enc",
            )

        return try {

            encryption.encryptFile(
                source,
                encryptedFile,
            )

            if (
                !encryptedFile.exists() ||
                encryptedFile.length() == 0L
            ) {

                encryptedFile.delete()

                throw IOException(
                    "Encrypted recording was not created.",
                )
            }

            /*
             * Never leave plaintext after successful encryption.
             */
            if (!source.delete()) {

                throw IOException(
                    "Encrypted successfully, but plaintext " +
                        "recording could not be deleted.",
                )
            }

            writeMetadata(
                encryptedFile,
                metadata.copy(
                    filePath =
                        encryptedFile.absolutePath,
                    storageScope =
                        storageScope,
                ),
            )

            encryptedFile

        } catch (error: Exception) {

            if (source.exists()) {
                /*
                 * Encryption failed:
                 * keep source so the recording is not lost.
                 */
                encryptedFile.delete()
            }

            throw error
        }
    }

    private fun writeMetadata(
        encryptedFile: File,
        metadata: RecordingMetadata,
    ) {

        val directory =
            ensureDirectory(
                metadataDirectoryFor(
                    metadata.storageScope,
                ),
            )

        val metadataFile =
            File(
                directory,
                "${encryptedFile.nameWithoutExtension}." +
                    METADATA_EXTENSION,
            )

        metadataFile.writeText(
            gson.toJson(
                metadata,
            ),
        )
    }

    /*
     * ---------------------------------------------------------
     * Pending recordings
     * ---------------------------------------------------------
     */

    fun listRecordingFiles(): List<File> {

        val directories =
            listOf(
                privateCallDirectory,
                publicCallDirectory,
            )

        return directories
            .flatMap { directory ->

                if (!directory.exists()) {
                    return@flatMap emptyList()
                }

                directory
                    .listFiles()
                    ?.filter {
                        it.isFile &&
                            it.extension.equals(
                                "enc",
                                ignoreCase = true,
                            )
                    }
                    ?: emptyList()
            }
            .distinctBy {
                it.absolutePath
            }
            .sortedBy {
                it.lastModified()
            }
    }

    fun readMetadata(
        recordingFile: File,
    ): RecordingMetadata? {

        val storageScope =
            if (
                recordingFile.absolutePath
                    .startsWith(
                        privateCallDirectory
                            .absolutePath,
                    )
            ) {
                "private"
            } else {
                "public"
            }

        val metadataDirectory =
            metadataDirectoryFor(
                storageScope,
            )

        val metadataFile =
            File(
                metadataDirectory,
                "${recordingFile.nameWithoutExtension}." +
                    METADATA_EXTENSION,
            )

        if (!metadataFile.exists()) {
            return null
        }

        return try {

            gson.fromJson(
                metadataFile.readText(),
                RecordingMetadata::class.java,
            )

        } catch (_: Exception) {

            null
        }
    }

    fun deleteRecording(
        recordingFile: File,
    ): Boolean {

        val storageScope =
            if (
                recordingFile.absolutePath
                    .startsWith(
                        privateCallDirectory
                            .absolutePath,
                    )
            ) {
                "private"
            } else {
                "public"
            }

        val metadataFile =
            File(
                metadataDirectoryFor(
                    storageScope,
                ),
                "${recordingFile.nameWithoutExtension}." +
                    METADATA_EXTENSION,
            )

        val recordingDeleted =
            !recordingFile.exists() ||
                recordingFile.delete()

        val metadataDeleted =
            !metadataFile.exists() ||
                metadataFile.delete()

        return recordingDeleted &&
            metadataDeleted
    }

    /*
     * ---------------------------------------------------------
     * Diagnostics
     * ---------------------------------------------------------
     */

    fun currentRecordingDirectoryPath(): String {

        return directoryFor(
            currentStorageScope(),
        ).absolutePath
    }

    private fun normalizeStorageScope(
        storageScope: String,
    ): String {

        return if (
            storageScope.equals(
                "private",
                ignoreCase = true,
            )
        ) {
            "private"
        } else {
            "public"
        }
    }

    private fun sanitizePhone(
        phone: String,
    ): String {

        return phone
            .filter {
                it.isDigit() ||
                    it == '+' ||
                    it == '-'
            }
            .ifBlank {
                "unknown"
            }
    }
}