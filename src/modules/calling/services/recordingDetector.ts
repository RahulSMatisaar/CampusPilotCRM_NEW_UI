import {
  dialerService,
} from './dialerService';

import {
  callSyncService,
} from './callSyncService';

import type {
  CallSyncRecord,
} from '../types/callSync.types';

interface MediaStoreRecording {
  id: string;
  displayName?: string;
  dateAdded: number;
  dateModified: number;
  duration: number;
  mimeType?: string;
  size: number;
  filePath?: string;
  contentUri?: string;
}

class RecordingDetector {
  private running = false;

  private timer:
    ReturnType<typeof setInterval> | null =
    null;

  private checking = false;
  private readonly intervalMs = 3000;

  async start(): Promise<void> {
    if (this.running) {
      return;
    }

    this.running = true;

    /*
     * Check immediately.
     */
    await this.check();

    /*
     * Continue checking while the app is alive.
     */
    this.timer =
      setInterval(() => {
        void this.check();
      }, this.intervalMs);
  }

  stop(): void {
    this.running = false;

    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private async check(): Promise<void> {
    if (!this.running || this.checking) {
      return;
    }

    this.checking = true;

    try {
      const pendingCalls =
        callSyncService
          .getPendingCalls()
          .filter(
            record =>
              !!record.callEndedAt,
          );

      if (!pendingCalls.length) {
        return;
      }
      /*
       * Find the earliest completed call.
       * We use it as the starting point for
       * one MediaStore query.
       */
      const earliestCallStart =
        Math.min(
          ...pendingCalls.map(
            call =>
              new Date(
                call.callStartedAt,
              ).getTime(),
          ),
        );

      const searchFrom =
        Math.max(
          0,
          earliestCallStart -
          30 * 1000,
        );

      /*
       * Get recordings once for this scan.
       * Every completed pending call will be
       * matched independently against this list.
       */
      const recordings =
        await dialerService
          .getRecentAudioRecordings(
            searchFrom,
          );
      if (!recordings.length) {
        return;
      }
      const matchedRecordingIds =
        callSyncService.getMatchedRecordingIds();

      let availableRecordings =
        recordings.filter(
          recording =>
            !matchedRecordingIds.has(
              recording.id,
            ),
        );

      for (
        const pendingCall
        of pendingCalls
      ) {
        const match =
          this.findMatchingRecording(
            pendingCall,
            availableRecordings,
          );

        if (!match) {
          continue;
        }
        matchedRecordingIds.add(
          match.id,
        );
        availableRecordings =
          availableRecordings.filter(
            recording =>
              recording.id !== match.id,
          );
       callSyncService.updateStatus(
  pendingCall.id,
  'pending',
  {
    recordingId: match.id,

    recordingPath:
      match.filePath ??
      match.contentUri,

    recordingDurationSeconds:
      Math.round(
        match.duration / 1000,
      ),
  },
);
        void callSyncService.syncRecord(
  pendingCall.id,
);
        console.log(
          '[RecordingDetector] Recording matched',
          {
            callId:
              pendingCall.id,

            leadId:
              pendingCall.leadId,

            recordingId:
              match.id,

            filePath:
              match.filePath,

            displayName:
              match.displayName,

            duration:
              match.duration,
          },
        );


      }

    } catch (error) {
      console.warn(
        '[RecordingDetector] Failed to check recordings:',
        error,
      );
    } finally {
      this.checking = false;
    }
  }

  private findMatchingRecording(
    call: CallSyncRecord,
    recordings: MediaStoreRecording[],
  ): MediaStoreRecording | null {
    const callStart =
      new Date(
        call.callStartedAt,
      ).getTime();

    const callEnd =
      call.callEndedAt
        ? new Date(
          call.callEndedAt,
        ).getTime()
        : Date.now();

    const expectedDuration =
      call.durationSeconds ?? 0;

    const normalizedPhone =
      this.normalizePhone(
        call.phoneNumber,
      );

    const candidates =
      recordings.filter(
        recording => {
          /*
           * Accept audio files only.
           */
          if (
            recording.mimeType &&
            !recording.mimeType
              .toLowerCase()
              .startsWith('audio/')
          ) {
            return false;
          }

          /*
           * MediaStore timestamps are seconds,
           * JavaScript timestamps are milliseconds.
           */
          const modifiedAt =
            recording.dateModified *
            1000;

          const addedAt =
            recording.dateAdded *
            1000;

          const recordingTime =
            Math.max(
              modifiedAt,
              addedAt,
            );

          /*
           * Recording must not be too old
           * relative to the call start.
           */
          if (
            recordingTime <
            callStart - 60 * 1000
          ) {
            return false;
          }

          /*
           * Allow the OEM recorder some time
           * after the call ends to finish writing.
           */
          if (
            recordingTime >
            callEnd + 5 * 60 * 1000
          ) {
            return false;
          }

          return true;
        },
      );

    if (!candidates.length) {
      return null;
    }

    /*
     * First choice:
     * phone number contained in the recording filename.
     *
     * Your tested OEM recorder generates names like:
     *
     * Suryawanshi Rahul D(9623620618)_20260831152932.mp3
     */
    if (normalizedPhone) {
      const phoneMatch =
        candidates.find(
          recording =>
            this.normalizePhone(
              recording.displayName,
            ).includes(
              normalizedPhone,
            ),
        );

      if (phoneMatch) {
        return phoneMatch;
      }
    }

    /*
     * Second choice:
     * duration similarity.
     *
     * This remains a fallback because the OEM
     * recording duration may differ from the
     * phone-state duration.
     */
    if (expectedDuration > 0) {
      const durationMatch =
        candidates
          .map(
            recording => ({
              recording,
              difference:
                Math.abs(
                  recording.duration /
                  1000 -
                  expectedDuration,
                ),
            }),
          )
          .sort(
            (a, b) =>
              a.difference -
              b.difference,
          )[0];

      if (
        durationMatch &&
        durationMatch.difference <= 10
      ) {
        return durationMatch.recording;
      }
    }

    /*
     * Final fallback:
     * use the newest candidate.
     */
    return (
      candidates.sort(
        (a, b) =>
          b.dateModified -
          a.dateModified,
      )[0] ?? null
    );
  }

  private normalizePhone(
    value?: string,
  ): string {
    if (!value) {
      return '';
    }

    return value.replace(
      /\D/g,
      '',
    );
  }
}

export const recordingDetector =
  new RecordingDetector();