# iOS Call Recording Audio Conversion & Backend Requirements

## 1. Background: Why Android OEM Call Recordings Fail on iOS

Android OEM dialers and third-party call recorders commonly save recordings in voice-telephony containers and codecs that **Android ExoPlayer** plays natively, but **iOS `AVPlayer` / `AVFoundation`** does **not** decode natively:

| Format / Extension | Container / Codec | Android (ExoPlayer) | iOS (`AVPlayer`) | Notes |
| --- | --- | --- | --- | --- |
| `.m4a` | ISO BMFF (`ftypM4A`, `ftypmp42`, `ftypisom`) + AAC | Supported | **Supported** | Recommended universal format |
| `.mp3` | ID3 / MPEG Layer-3 | Supported | **Supported** | Universal fallback |
| `.aac` | Raw ADTS AAC (`0xFF 0xF0..`) | Supported | **Supported** | Seek duration metadata can be less accurate than `.m4a` |
| `.wav` | RIFF WAVE (PCM) | Supported | **Supported** | Large file size |
| `.caf` | Core Audio Format (`caff`) | Limited | **Supported** | Apple-specific container |
| `.amr` / `.awb` | `#!AMR` / `#!AMR-WB` | Supported | **Unsupported** | Very common on Xiaomi, Vivo, Oppo, Samsung OEM recorders |
| `.3gp` / `.3gpp` | 3GPP (`ftyp3gp*`) + AMR / H.263 | Supported | **Unsupported** | Legacy Android `MediaRecorder` default |
| `.opus` / `.ogg` / `.oga` | Ogg (`OggS`) + Opus / Vorbis | Supported | **Unsupported** | `AVPlayer` rejects Ogg/Opus containers |
| `.webm` | Matroska/EBML (`0x1A 0x45 0xDF 0xA3`) + Opus | Supported | **Unsupported** | WebRTC / Chromium / Android WebM recordings |

### Mobile Client Behavior
- **Android**: Playback continues unchanged via ExoPlayer (`AMR`, `3GP`, `Opus`, `M4A`, `MP3`, `AAC`, `WAV` all remain enabled).
- **iOS**: The client inspects recording metadata (`fileName`, `contentType`) and post-download header magic bytes (`File.type` + first 32 bytes). If an unsupported format is detected, iOS deletes the cached file, skips `AVPlayer`, and displays a clear conversion notice inside `CallPlayerModal`.

---

## 2. Recommended Backend Transcoding (`ffmpeg`)

Transcode non-iOS formats (`.amr`, `.awb`, `.3gp`, `.3gpp`, `.opus`, `.ogg`, `.oga`, `.webm`) on the backend into **AAC-in-M4A** (preferred) or **MP3**:

### Option A — AAC-in-M4A (Recommended)
```bash
ffmpeg -y -i input_recording.amr \
  -vn \
  -c:a aac \
  -b:a 64k \
  -ar 44100 \
  -ac 1 \
  -movflags +faststart \
  output_recording.m4a
```
Why AAC-in-M4A:
- Smallest voice bitrate/size (`~480 KB/min` at 64 kbps mono).
- Plays natively on both **iOS (`AVPlayer`)** and **Android (`ExoPlayer`)**.
- `-movflags +faststart` places the `moov` atom at the start of the file so `AVPlayer` reads duration and starts playback immediately.

### Option B — MP3 (Alternative)
```bash
ffmpeg -y -i input_recording.amr \
  -vn \
  -c:a libmp3lame \
  -b:a 64k \
  -ar 44100 \
  -ac 1 \
  output_recording.mp3
```

### Recommended Pipeline Strategy
1. **Transcode on Upload (`POST /CallDetails/Create`)**:
   - Accept the Android recording upload as-is so Android upload reliability/latency is unaffected.
   - Enqueue a background worker (or transcode synchronously if file < 5 MB) when magic bytes or extension match `amr`, `awb`, `3gp`, `3gpp`, `opus`, `ogg`, `oga`, or `webm`.
   - Store the transcoded `.m4a` alongside (or replacing) the original, and update stored metadata (`fileName`, `contentType`, `durationSeconds`).
2. **On-Demand Fallback on Download**:
   - If legacy recordings already exist in storage in `.amr` / `.3gp` / `.opus`, transcode-and-cache on first download request (or via a one-time backfill job).

---

## 3. `/CallDetails/DownloadRecording` Response Header Requirements

Endpoint: `GET /api/CallDetails/DownloadRecording?callId={callId}`

1. **`Content-Type`**:
   - Return the exact audio MIME type matching the served bytes, **never** `application/octet-stream` or `text/plain` when serving audio:
     - `.m4a`: `audio/mp4` (or `audio/m4a`)
     - `.mp3`: `audio/mpeg`
     - `.aac`: `audio/aac`
     - `.wav`: `audio/wav`
2. **`Content-Disposition`**:
   - Include a filename with the matching extension:
     ```http
     Content-Disposition: inline; filename="Call-12345.m4a"
     ```
   - Never serve extensionless filenames when an extension is known.
3. **`Content-Length` & Range Support**:
   - Include accurate `Content-Length` and `Accept-Ranges: bytes` headers so download progress and `AVAsset` duration parsing behave consistently.
4. **Authentication Errors**:
   - Return HTTP **`401 Unauthorized`** (not an HTTP `200` HTML login redirect) when the bearer token is expired or invalid so the mobile app's 401 refresh-and-retry flow triggers cleanly.

---

## 4. `/CallDetails/GetRecordingsByLeadId` Metadata Updates

Endpoint: `GET /api/CallDetails/GetRecordingsByLeadId?leadId={leadId}`

Ensure each recording item returns accurate, post-transcoding metadata:
- `fileName` / `originalFileName`: reflects the playable extension (e.g., `"Call-12345.m4a"` instead of `"Call-12345.amr"` or extensionless `"Call-12345"`).
- `contentType`: non-null audio MIME type (e.g., `"audio/mp4"`, `"audio/mpeg"`). Note that the mobile client's `hasRecordingFile()` treats an explicit `contentType: null` as unavailable.
- `downloadUrl`: non-null download URL/path when a recording file exists.
- `duration` / `durationSeconds`: numeric duration in seconds.
- Optional recommended fields:
  - `audioCodec` (e.g., `"aac"`, `"mp3"`, `"amr_nb"`)
  - `isIosPlayable` (`boolean`) or `transcodeStatus` (`"completed" | "pending" | "failed"`) so the UI can show a "Processing recording..." state if async transcoding is still in flight.
