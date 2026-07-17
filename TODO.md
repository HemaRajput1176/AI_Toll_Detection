# TODO - Video Folder Simulation (Industrial CCTV)


- [x] Backend: Add MP4 video looping source support (backend/videos/*.mp4) inside existing `CameraStreamManager` without changing AI pipeline.

- [x] Backend: Implement scanning of `backend/videos/` and auto-registration of cameras with stable IDs.

- [x] Backend: Extend camera runtime state with video source info (video path vs rtsp url) while keeping existing DB fields compatible.


- [x] Backend: Ensure `_process_camera()` seeks back to frame 0 and never crashes when video ends/disconnects.

- [ ] Backend: Optionally add per-camera websocket endpoints `/ws/camera/{id}` without breaking existing `/api/cameras/ws`.
- [ ] Frontend: Add industrial monitoring dashboard page and camera management page matching spec.
- [ ] Frontend: Add routes and navigation integration.
- [ ] Test: Start backend, drop MP4s into `backend/videos/`, verify continuous loop + AI events + WS updates.

