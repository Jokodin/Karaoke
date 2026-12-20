if (globalThis.__karaokeQueueWatcher) {
  // A reload can inject this twice into the same YouTube tab.
} else {
  globalThis.__karaokeQueueWatcher = true;

  let activeId = "";
  let sawPlay = false;
  let reported = false;
  const boundVideos = new WeakSet();

  function currentVideoId() {
    try {
      return new URL(location.href).searchParams.get("v");
    } catch (err) {
      return null;
    }
  }

  function player() {
    return document.querySelector("#movie_player");
  }

  function mainVideo() {
    return document.querySelector("video.html5-main-video");
  }

  function inAd() {
    const node = player();
    if (!node) return false;
    return node.classList.contains("ad-showing") || node.classList.contains("ad-interrupting");
  }

  function notePlaying(videoId) {
    if (!videoId || inAd()) return;
    if (videoId !== activeId) {
      activeId = videoId;
      sawPlay = false;
      reported = false;
    }
    sawPlay = true;
  }

  function noteEnded(videoId) {
    if (!videoId || inAd() || !sawPlay || reported) return;
    if (activeId && videoId !== activeId) return;
    reported = true;
    chrome.runtime.sendMessage({ type: "video-ended", videoId });
  }

  function bind(video) {
    if (!video || boundVideos.has(video)) return;
    boundVideos.add(video);
    video.addEventListener("playing", () => notePlaying(currentVideoId()));
    video.addEventListener("ended", () => noteEnded(currentVideoId()));
  }

  function check() {
    const videoId = currentVideoId();
    const video = mainVideo();
    const movie = player();
    bind(video);

    if (video && video.currentTime > 1 && !video.paused && !video.ended) {
      notePlaying(videoId);
    }

    let playerState = null;
    if (movie && typeof movie.getPlayerState === "function") {
      try {
        playerState = movie.getPlayerState();
      } catch (err) {
        playerState = null;
      }
    }

    if (playerState === 1) notePlaying(videoId);
    if (playerState === 0 || (video && video.ended)) noteEnded(videoId);
  }

  check();
  setInterval(check, 1000);
  document.addEventListener("yt-navigate-finish", check);
}
