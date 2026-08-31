package com.anonymous.CampusPilotCRM.recording

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

class RecordingEncryption {

    companion object {
        private const val ANDROID_KEYSTORE =
            "AndroidKeyStore"

        private const val KEY_ALIAS =
            "CampusPilotCallRecordingKey"

        private const val TRANSFORMATION =
            "AES/GCM/NoPadding"

        private const val GCM_TAG_LENGTH_BITS =
            128

        private const val IV_LENGTH_BYTES =
            12
    }

    fun encryptFile(
        source: File,
        destination: File,
    ) {
        require(source.exists()) {
            "Source recording does not exist."
        }

        val cipher =
            Cipher.getInstance(
                TRANSFORMATION,
            )

        cipher.init(
            Cipher.ENCRYPT_MODE,
            getOrCreateKey(),
        )

        val iv =
            cipher.iv

        FileOutputStream(
            destination,
        ).use { output ->

            output.write(iv)

            FileInputStream(
                source,
            ).use { input ->

                val inputBuffer =
                    ByteArray(
                        8192,
                    )

                var bytesRead =
                    input.read(
                        inputBuffer,
                    )

                while (
                    bytesRead != -1
                ) {
                    val encrypted =
                        cipher.update(
                            inputBuffer,
                            0,
                            bytesRead,
                        )

                    if (
                        encrypted != null
                    ) {
                        output.write(
                            encrypted,
                        )
                    }

                    bytesRead =
                        input.read(
                            inputBuffer,
                        )
                }

                val finalBytes =
                    cipher.doFinal()

                if (
                    finalBytes.isNotEmpty()
                ) {
                    output.write(
                        finalBytes,
                    )
                }
            }
        }
    }

    private fun getOrCreateKey(): SecretKey {
        val keyStore =
            KeyStore.getInstance(
                ANDROID_KEYSTORE,
            )

        keyStore.load(
            null,
        )

        val existingKey =
            keyStore.getKey(
                KEY_ALIAS,
                null,
            )

        if (
            existingKey is SecretKey
        ) {
            return existingKey
        }

        val keyGenerator =
            KeyGenerator.getInstance(
                KeyProperties.KEY_ALGORITHM_AES,
                ANDROID_KEYSTORE,
            )

        val spec =
            KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or
                    KeyProperties.PURPOSE_DECRYPT,
            )
                .setBlockModes(
                    KeyProperties.BLOCK_MODE_GCM,
                )
                .setEncryptionPaddings(
                    KeyProperties.ENCRYPTION_PADDING_NONE,
                )
                .setKeySize(
                    256,
                )
                .build()

        keyGenerator.init(
            spec,
        )

        return keyGenerator.generateKey()
    }
}