// River Musa theme behaviour: menu and sub-menus, social icons, videos (host card,
// slideshow, posts, episode cards), downloads, sticky-header shadow, brand initials,
// hero title accent, copy-link button and footer year. No dependencies.
(function () {
  'use strict';
  var doc = document;
  var root = doc.documentElement;

  // Sub-menus: in the Link List, a link whose name starts with "_" becomes a
  // sub-item of the closest link above it without "_".
  var menuList = doc.querySelector('.site-nav .widget-content > ul');
  if (menuList) {
    var parentItem = null;
    var menuItems = Array.prototype.slice.call(menuList.children);
    for (var mi = 0; mi < menuItems.length; mi++) {
      var item = menuItems[mi];
      var link = item.querySelector('a');
      if (!link) continue;
      var label = link.textContent.replace(/^\s+/, '');
      if (label.charAt(0) === '_' && parentItem) {
        link.textContent = label.replace(/^_+\s*/, '');
        var sub = parentItem.querySelector('ul.sub-menu');
        if (!sub) {
          sub = doc.createElement('ul');
          sub.className = 'sub-menu';
          parentItem.appendChild(sub);
          parentItem.classList.add('has-sub');
          var subToggle = doc.createElement('button');
          subToggle.type = 'button';
          subToggle.className = 'sub-toggle';
          subToggle.setAttribute('aria-expanded', 'false');
          subToggle.setAttribute('aria-label', 'Show ' + parentItem.querySelector('a').textContent.trim() + ' pages');
          subToggle.innerHTML = '<svg aria-hidden="true" fill="none" height="16" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4" viewBox="0 0 24 24" width="16"><polyline points="6 9 12 15 18 9"/></svg>';
          parentItem.insertBefore(subToggle, sub);
        }
        sub.appendChild(item);
      } else {
        if (label.charAt(0) === '_') link.textContent = label.replace(/^_+\s*/, '');
        parentItem = item;
      }
    }
    menuList.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.sub-toggle') : null;
      if (!btn) return;
      var li = btn.parentNode;
      var open = !li.classList.contains('open');
      var siblings = menuList.querySelectorAll('li.has-sub.open');
      for (var si = 0; si < siblings.length; si++) {
        siblings[si].classList.remove('open');
        siblings[si].querySelector('.sub-toggle').setAttribute('aria-expanded', 'false');
      }
      if (open) li.classList.add('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  // Social links: add an icon based on the link's address
  var socialIcons = {
    youtube: '<rect x="2" y="5" width="20" height="14" rx="4"/><polygon points="10 9 15 12 10 15 10 9"/>',
    tiktok: '<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.6 2.6 2.6 4.6 5 4.8"/>',
    instagram: '<rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/>',
    linkedin: '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/>',
    facebook: '<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>',
    x: '<path d="M4 4l16 16"/><path d="M20 4L4 20"/>',
    whatsapp: '<path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.4A8.4 8.4 0 1 1 21 11.5z"/>',
    spotify: '<circle cx="12" cy="12" r="10"/><path d="M7 9.5c3.5-1 7.5-.7 10.5 1"/><path d="M7.5 12.7c2.9-.8 6-.5 8.5.9"/><path d="M8 15.8c2.3-.6 4.6-.4 6.6.7"/>',
    podcast: '<circle cx="12" cy="11" r="3"/><path d="M8.5 16.5a6 6 0 1 1 7 0"/><path d="M12 14v8"/>',
    email: '<rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="22 6 12 13 2 6"/>',
    telegram: '<path d="M21.5 4.5L2.5 11.8l6 2.2 2.3 6.5 3.4-4.2 5 3.7z"/><path d="M8.5 14l8.5-6"/>',
    donate: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>'
  };
  function socialType(href) {
    var h = (href || '').toLowerCase();
    if (h.indexOf('mailto:') === 0) return 'email';
    if (h.indexOf('tel:') === 0) return 'phone';
    if (/youtube\.com|youtu\.be/.test(h)) return 'youtube';
    if (/tiktok\.com/.test(h)) return 'tiktok';
    if (/instagram\.com/.test(h)) return 'instagram';
    if (/linkedin\.com/.test(h)) return 'linkedin';
    if (/facebook\.com|fb\.com|fb\.me/.test(h)) return 'facebook';
    if (/(^|\/\/|\.)(x|twitter)\.com/.test(h)) return 'x';
    if (/whatsapp\.com|wa\.me/.test(h)) return 'whatsapp';
    if (/(^|\/\/|\.)(t\.me|telegram\.me|telegram\.org)/.test(h)) return 'telegram';
    if (/paypal\.|ko-fi\.com|buymeacoffee\.com|patreon\.com|betterplace\.|gofundme\.com|buy\.stripe\.com|donate|spende/.test(h)) return 'donate';
    if (/spotify\.com/.test(h)) return 'spotify';
    if (/podcasts\.apple\.com|anchor\.fm|podbean|buzzsprout/.test(h)) return 'podcast';
    return 'link';
  }
  var socialLinks = doc.querySelectorAll('#footer-connect .widget-content a, #LinkList6 .widget-content a, #footer-actions .widget-content a');
  for (var so = 0; so < socialLinks.length; so++) {
    var sl = socialLinks[so];
    if (sl.querySelector('svg')) continue;
    var svg = '<svg aria-hidden="true" class="social-icon" fill="none" height="18" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24" width="18">' + socialIcons[socialType(sl.getAttribute('href'))] + '</svg>';
    sl.insertAdjacentHTML('afterbegin', svg);
    if (/^https?:/i.test(sl.getAttribute('href') || '')) {
      sl.setAttribute('target', '_blank');
      sl.setAttribute('rel', 'noopener');
    }
  }
  // Footer buttons (WhatsApp, Telegram, donate): donation links are the solid teal button
  var actionLinks = doc.querySelectorAll('#footer-actions .widget-content a');
  for (var ac = 0; ac < actionLinks.length; ac++) {
    var donate = socialType(actionLinks[ac].getAttribute('href')) === 'donate';
    actionLinks[ac].className = 'btn ' + (donate ? 'btn-primary' : 'btn-footer');
  }
  var actions = doc.getElementById('footer-actions');
  if (actions && actionLinks.length) actions.classList.add('has-items');

  // "Listen on" badges in the hero: hidden until the list has links
  var listen = doc.getElementById('LinkList6');
  if (listen && listen.querySelector('.widget-content a')) listen.classList.add('has-items');

  // ---------- Shared helpers ----------
  var ytPattern = /(?:youtube\.com\/(?:watch\?(?:[^\s"'<>]*&)?v=|embed\/|shorts\/|live\/|v\/|video\/)|youtu\.be\/|youtube-nocookie\.com\/embed\/)([A-Za-z0-9_-]{11})/;
  var googleImage = /^https?:\/\/([a-z0-9-]+\.)*(googleusercontent\.com|blogspot\.com|ggpht\.com)\//i;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function ytId(text) {
    var m = ytPattern.exec(text || '');
    return m ? m[1] : null;
  }
  function ytFrame(id) {
    var frame = doc.createElement('iframe');
    frame.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1';
    frame.title = 'YouTube video';
    frame.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture');
    frame.setAttribute('allowfullscreen', '');
    return frame;
  }
  // Sharpest available YouTube thumbnail: HD (maxresdefault, 16:9) when the video
  // has one, otherwise the standard one (YouTube serves a 120px grey image for
  // missing HD thumbnails, so check the loaded width too)
  function setYtThumb(img, id) {
    var fallback = function () {
      if (img.src.indexOf('/hqdefault.jpg') < 0) img.src = 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg';
    };
    img.addEventListener('error', fallback);
    img.addEventListener('load', function () { if (img.naturalWidth > 0 && img.naturalWidth <= 120) fallback(); });
    img.src = 'https://i.ytimg.com/vi/' + id + '/maxresdefault.jpg';
  }
  var PLAY_ICON = '<span class="yt-play-icon" aria-hidden="true"><svg fill="currentColor" height="28" viewBox="0 0 24 24" width="28"><polygon points="8 5 19 12 8 19 8 5"/></svg></span>';
  // A YouTube thumbnail with a play button. The real player loads only when
  // pressed, which keeps pages fast. onPlay(box) is called when it starts.
  function makeVideo(id, label, onPlay) {
    var box = doc.createElement('div');
    box.className = 'yt-lite';
    box.setAttribute('data-yt', id);
    var btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'yt-lite-play';
    btn.setAttribute('aria-label', label ? 'Play video: ' + label : 'Play video');
    var img = doc.createElement('img');
    img.alt = '';
    img.loading = 'lazy';
    setYtThumb(img, id);
    btn.appendChild(img);
    btn.insertAdjacentHTML('beforeend', PLAY_ICON);
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      box.innerHTML = '';
      box.appendChild(ytFrame(id));
      box.classList.add('is-playing');
      if (onPlay) onPlay(box);
    });
    box.appendChild(btn);
    // Printed pages show the video's address instead of a picture that can't play
    var printNote = doc.createElement('span');
    printNote.className = 'yt-print';
    printNote.textContent = 'Video: https://youtu.be/' + id;
    box.appendChild(printNote);
    return box;
  }

  // Host card video: a YouTube link (or YouTube embed) in the host card gadget
  // replaces the microphone with the video.
  var hostCard = doc.querySelector('.host-card');
  var hostRole = hostCard ? hostCard.querySelector('.host-role') : null;
  function findVideoId(node) {
    var frames = node.querySelectorAll('iframe');
    for (var fi = 0; fi < frames.length; fi++) {
      var fid = ytId(frames[fi].getAttribute('src'));
      if (fid) { frames[fi].parentNode.removeChild(frames[fi]); return fid; }
    }
    var anchors = node.querySelectorAll('a');
    for (var ai = 0; ai < anchors.length; ai++) {
      var aid = ytId(anchors[ai].getAttribute('href'));
      if (aid) { anchors[ai].parentNode.removeChild(anchors[ai]); return aid; }
    }
    var walker = doc.createTreeWalker(node, 4, null, false);
    var textNode;
    while ((textNode = walker.nextNode())) {
      var tid = ytId(textNode.nodeValue);
      if (tid) {
        textNode.nodeValue = textNode.nodeValue.replace(/\S*(?:youtube\.com|youtu\.be)\S*/, '').replace(/\s+$/, '');
        return tid;
      }
    }
    return null;
  }
  if (hostCard && hostRole) {
    var videoId = findVideoId(hostRole);
    if (videoId) {
      var paras = hostRole.querySelectorAll('p, div');
      for (var pi = 0; pi < paras.length; pi++) {
        if (!paras[pi].textContent.trim() && !paras[pi].querySelector('img')) paras[pi].parentNode.removeChild(paras[pi]);
      }
      var avatarSlot = hostCard.querySelector('.host-avatar');
      var video = makeVideo(videoId, (hostCard.querySelector('.host-name') || {}).textContent);
      video.classList.add('host-video');
      if (avatarSlot) avatarSlot.parentNode.replaceChild(video, avatarSlot);
      else hostCard.insertBefore(video, hostCard.firstChild);
      hostCard.classList.add('has-video');
    }
  }

  // ---------- Slideshow (Link List: name = caption, address = photo or YouTube link) ----------
  function driveFileId(url) {
    var m = /drive\.google\.com\/(?:file\/d\/|open\?(?:[^#]*&)?id=|uc\?(?:[^#]*&)?id=|thumbnail\?(?:[^#]*&)?id=)([A-Za-z0-9_-]{10,})/.exec(url || '');
    return m ? m[1] : null;
  }
  function photoUrl(url) {
    var did = driveFileId(url);
    if (did) return 'https://drive.google.com/thumbnail?id=' + did + '&sz=w1600';
    if (googleImage.test(url)) {
      return url.replace(/\/s\d+(-[a-z]+)*\//i, '/s1600/').replace(/=s\d+(-[a-z]+)*$/i, '=s1600');
    }
    return url;
  }
  function photoThumb(url) {
    var did = driveFileId(url);
    if (did) return 'https://drive.google.com/thumbnail?id=' + did + '&sz=w320';
    if (googleImage.test(url)) {
      return url.replace(/\/s\d+(-[a-z]+)*\//i, '/s320/').replace(/=s\d+(-[a-z]+)*$/i, '=s320');
    }
    return url;
  }
  var slideLinks = doc.querySelectorAll('#slideshow .widget-content li a');
  var showcase = doc.getElementById('showcase');
  if (showcase && slideLinks.length) {
    var slideList = slideLinks[0].closest('ul');
    var slider = doc.createElement('div');
    slider.className = 'slider';
    slider.setAttribute('role', 'region');
    slider.setAttribute('aria-roledescription', 'carousel');
    slider.setAttribute('aria-label', 'Slideshow');
    // A slide's video started: hide the arrows (they cover YouTube's buttons) and stop autoplay
    var onSlidePlay = function (box) {
      box.parentNode.parentNode.classList.add('is-playing');
      slider.classList.add('video-playing');
      stopAuto();
    };
    var track = doc.createElement('div');
    track.className = 'slider-track';
    slider.appendChild(track);
    var total = slideLinks.length;
    for (var sIdx = 0; sIdx < total; sIdx++) {
      var href = slideLinks[sIdx].getAttribute('href') || '';
      var caption = slideLinks[sIdx].textContent.trim();
      if (caption === '-' || caption === '.' || caption === href) caption = '';
      var slide = doc.createElement('div');
      slide.className = 'slide';
      slide.setAttribute('role', 'group');
      slide.setAttribute('aria-roledescription', 'slide');
      slide.setAttribute('aria-label', (sIdx + 1) + ' of ' + total + (caption ? ': ' + caption : ''));
      var media = doc.createElement('div');
      media.className = 'slide-media';
      var vid = ytId(href);
      if (vid) {
        slide.classList.add('is-video');
        media.appendChild(makeVideo(vid, caption, onSlidePlay));
      } else {
        var pic = doc.createElement('img');
        pic.alt = caption;
        pic.loading = sIdx === 0 ? 'eager' : 'lazy';
        pic.src = photoUrl(href);
        media.appendChild(pic);
      }
      slide.appendChild(media);
      if (caption) {
        var cap = doc.createElement('p');
        cap.className = 'slide-caption';
        cap.textContent = caption;
        slide.appendChild(cap);
      }
      track.appendChild(slide);
    }
    var slides = track.children;
    var current = 0;
    var dots = [];
    var dotBar = null;
    function resetVideos(except) {
      for (var r = 0; r < slides.length; r++) {
        if (r === except) continue;
        var playing = slides[r].querySelector('.yt-lite.is-playing');
        if (playing) {
          var fresh = makeVideo(playing.getAttribute('data-yt'), slides[r].getAttribute('aria-label'), onSlidePlay);
          playing.parentNode.replaceChild(fresh, playing);
          slides[r].classList.remove('is-playing');
        }
      }
    }
    function goTo(n, instant) {
      current = (n + total) % total;
      track.scrollTo({ left: current * track.clientWidth, behavior: instant || reduceMotion ? 'auto' : 'smooth' });
      markCurrent();
    }
    function markCurrent() {
      for (var q = 0; q < dots.length; q++) {
        dots[q].classList.toggle('is-active', q === current);
        dots[q].setAttribute('aria-current', q === current ? 'true' : 'false');
      }
      // Keep the active thumbnail in view without scrolling the page
      var on = dots[current];
      if (on) {
        if (on.offsetLeft < dotBar.scrollLeft) dotBar.scrollLeft = on.offsetLeft - 8;
        else if (on.offsetLeft + on.offsetWidth > dotBar.scrollLeft + dotBar.clientWidth) dotBar.scrollLeft = on.offsetLeft + on.offsetWidth - dotBar.clientWidth + 8;
      }
      resetVideos(current);
      slider.classList.toggle('video-playing', slides[current].classList.contains('is-playing'));
    }
    var scrollTimer = null;
    track.addEventListener('scroll', function () {
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(function () {
        var n = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
        if (n !== current) { current = n; markCurrent(); }
      }, 80);
    }, { passive: true });
    window.addEventListener('resize', function () { goTo(current, true); });
    if (total > 1) {
      var arrow = function (cls, label, points, step) {
        var btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = 'slider-arrow ' + cls;
        btn.setAttribute('aria-label', label);
        btn.innerHTML = '<svg aria-hidden="true" fill="none" height="22" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4" viewBox="0 0 24 24" width="22"><polyline points="' + points + '"/></svg>';
        btn.addEventListener('click', function () { stopAuto(); goTo(current + step); });
        slider.appendChild(btn);
      };
      arrow('slider-prev', 'Previous slide', '15 18 9 12 15 6', -1);
      arrow('slider-next', 'Next slide', '9 18 15 12 9 6', 1);
      // Thumbnail strip: one small picture per slide (the video's thumbnail or the photo)
      dotBar = doc.createElement('div');
      dotBar.className = 'slider-thumbs';
      for (var dIdx = 0; dIdx < total; dIdx++) {
        var dot = doc.createElement('button');
        dot.type = 'button';
        dot.setAttribute('aria-label', 'Go to slide ' + (dIdx + 1));
        var dHref = slideLinks[dIdx].getAttribute('href') || '';
        var dVid = ytId(dHref);
        var dImg = doc.createElement('img');
        dImg.alt = '';
        dImg.loading = 'lazy';
        dImg.src = dVid ? 'https://i.ytimg.com/vi/' + dVid + '/mqdefault.jpg' : photoThumb(dHref);
        dot.appendChild(dImg);
        if (dVid) dot.insertAdjacentHTML('beforeend', '<span class="slider-thumb-play" aria-hidden="true"><svg fill="currentColor" height="12" viewBox="0 0 24 24" width="12"><polygon points="8 5 19 12 8 19 8 5"/></svg></span>');
        dot.addEventListener('click', (function (k) { return function () { stopAuto(); goTo(k); }; })(dIdx));
        dotBar.appendChild(dot);
        dots.push(dot);
      }
      slider.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') { stopAuto(); goTo(current - 1); }
        if (e.key === 'ArrowRight') { stopAuto(); goTo(current + 1); }
      });
    }
    // Photos advance every 6 seconds; stops for good once someone interacts or plays a video
    var autoTimer = null;
    var hovering = false;
    function stopAuto() { if (autoTimer) { clearInterval(autoTimer); autoTimer = null; } }
    if (total > 1 && !reduceMotion) {
      autoTimer = setInterval(function () {
        if (hovering || doc.hidden || slides[current].classList.contains('is-playing')) return;
        goTo(current + 1);
      }, 6000);
      slider.addEventListener('mouseenter', function () { hovering = true; });
      slider.addEventListener('mouseleave', function () { hovering = false; });
      slider.addEventListener('focusin', function () { hovering = true; });
      slider.addEventListener('focusout', function () { hovering = false; });
      track.addEventListener('touchstart', stopAuto, { passive: true });
    }
    slideList.parentNode.replaceChild(slider, slideList);
    if (dots.length) slider.parentNode.insertBefore(dotBar, slider.nextSibling);
    markCurrent();
    showcase.classList.add('has-slides');
  }

  // ---------- Downloads (Link List: name = title, address = file link) ----------
  function downloadInfo(url, name) {
    var u = url || '';
    var id;
    var info = { href: u, type: '' };
    if ((id = /docs\.google\.com\/document\/d\/([A-Za-z0-9_-]+)/.exec(u))) {
      info.href = 'https://docs.google.com/document/d/' + id[1] + '/export?format=pdf'; info.type = 'PDF';
    } else if ((id = /docs\.google\.com\/spreadsheets\/d\/([A-Za-z0-9_-]+)/.exec(u))) {
      info.href = 'https://docs.google.com/spreadsheets/d/' + id[1] + '/export?format=xlsx'; info.type = 'Spreadsheet';
    } else if ((id = /docs\.google\.com\/presentation\/d\/([A-Za-z0-9_-]+)/.exec(u))) {
      info.href = 'https://docs.google.com/presentation/d/' + id[1] + '/export/pdf'; info.type = 'PDF';
    } else if ((id = driveFileId(u))) {
      info.href = 'https://drive.google.com/uc?export=download&id=' + id;
    } else if (/dropbox\.com/.test(u)) {
      info.href = u.replace(/([?&])dl=0/, '$1dl=1');
    }
    if (!info.type) {
      var ext = /\.([a-z0-9]{2,4})(?:[?#]|$)/i.exec(u.split('?')[0]) || /\(?\b(pdf|docx?|xlsx?|csv|pptx?|zip|mp3|wav|m4a|mp4|mov|jpe?g|png)\b\)?\s*$/i.exec(name || '');
      var e = ext ? ext[1].toLowerCase() : '';
      var types = { pdf: 'PDF', doc: 'Word', docx: 'Word', xls: 'Spreadsheet', xlsx: 'Spreadsheet', csv: 'Spreadsheet', ppt: 'Slides', pptx: 'Slides', zip: 'ZIP', mp3: 'Audio', wav: 'Audio', m4a: 'Audio', mp4: 'Video', mov: 'Video', jpg: 'Image', jpeg: 'Image', png: 'Image' };
      info.type = types[e] || 'File';
    }
    return info;
  }
  var dlLinks = doc.querySelectorAll('#downloads-widgets .widget-content li a');
  var dlSection = doc.getElementById('downloads');
  if (dlSection && dlLinks.length) {
    var dlList = dlLinks[0].closest('ul');
    dlList.classList.add('dl-grid');
    for (var dl = 0; dl < dlLinks.length; dl++) {
      var a = dlLinks[dl];
      var title = a.textContent.trim();
      var infoD = downloadInfo(a.getAttribute('href'), title);
      var li = a.parentNode;
      li.className = 'dl-card';
      li.innerHTML = '<span class="dl-icon" aria-hidden="true"><svg fill="none" height="24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24" width="24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" x2="12" y1="11" y2="17"/><polyline points="9 14 12 17 15 14"/></svg></span>';
      var body = doc.createElement('div');
      body.className = 'dl-body';
      var t = doc.createElement('p');
      t.className = 'dl-title';
      t.textContent = title;
      var ty = doc.createElement('p');
      ty.className = 'dl-type';
      ty.textContent = infoD.type;
      body.appendChild(t);
      body.appendChild(ty);
      li.appendChild(body);
      var btnD = doc.createElement('a');
      btnD.className = 'btn btn-primary dl-btn';
      btnD.href = infoD.href;
      btnD.target = '_blank';
      btnD.rel = 'noopener';
      btnD.setAttribute('aria-label', 'Download ' + title);
      btnD.textContent = 'Download';
      li.appendChild(btnD);
    }
    dlSection.classList.add('has-items');
  }

  // ---------- Videos inside posts and pages ----------
  // YouTube videos added with Blogger's video button (or pasted embed code), and
  // YouTube links on their own line, become the same thumbnail player.
  // "Own line" means only line breaks around it, even inside a bigger paragraph
  // (Blogger's editor often joins lines with <br>); a link inside a sentence stays a link.
  function isBlank(node) {
    return node.nodeType === 3 ? !node.nodeValue.trim() : (node.nodeType === 1 && node.tagName !== 'BR' && node.tagName !== 'IMG' && !node.querySelector('img, iframe') && !node.textContent.trim());
  }
  function lineBoundary(node, dir) {
    var sib = node[dir];
    while (sib && isBlank(sib)) sib = sib[dir];
    return sib;
  }
  function ownLine(node, root) {
    // climb out of inline wrappers (<span>, <b>, <u> ...) that hold nothing else
    var el = node;
    while (el.parentNode && el.parentNode !== root && /^(SPAN|B|STRONG|I|EM|U|FONT|SMALL)$/.test(el.parentNode.tagName) &&
      el.parentNode.textContent.trim() === el.textContent.trim()) el = el.parentNode;
    var before = lineBoundary(el, 'previousSibling'), after = lineBoundary(el, 'nextSibling');
    if ((before && before.tagName !== 'BR') || (after && after.tagName !== 'BR')) return null;
    return { el: el, before: before, after: after };
  }
  function placeVideo(line, id, label) {
    // the player is a block, so line breaks right next to it would only add empty lines
    if (line.after) line.after.parentNode.removeChild(line.after);
    if (line.before) line.before.parentNode.removeChild(line.before);
    line.el.parentNode.replaceChild(makeVideo(id, label), line.el);
  }
  var postBodies = doc.querySelectorAll('.post-single .post-body');
  for (var pb = 0; pb < postBodies.length; pb++) {
    var bodyEl = postBodies[pb];
    var frames = bodyEl.querySelectorAll('iframe');
    for (var fr = 0; fr < frames.length; fr++) {
      var fid = ytId(frames[fr].getAttribute('src')) || frames[fr].getAttribute('youtube-src-id');
      if (fid && /^[A-Za-z0-9_-]{11}$/.test(fid)) frames[fr].parentNode.replaceChild(makeVideo(fid, frames[fr].getAttribute('title') || ''), frames[fr]);
    }
    var links = bodyEl.querySelectorAll('a[href]');
    for (var li2 = 0; li2 < links.length; li2++) {
      var lid = ytId(links[li2].getAttribute('href'));
      var lline = lid && links[li2].parentNode ? ownLine(links[li2], bodyEl) : null;
      if (lline) placeVideo(lline, lid, links[li2].textContent.trim());
    }
    var tw = doc.createTreeWalker(bodyEl, 4, null, false);
    var bare = [];
    var tn;
    while ((tn = tw.nextNode())) {
      if (tn.parentNode.closest('a, iframe, script, style, .yt-lite')) continue;
      if (/^\s*https?:\/\/\S+\s*$/.test(tn.nodeValue) && ytId(tn.nodeValue)) bare.push(tn);
    }
    for (var bIdx = 0; bIdx < bare.length; bIdx++) {
      var bline = ownLine(bare[bIdx], bodyEl);
      if (bline) placeVideo(bline, ytId(bare[bIdx].nodeValue), '');
    }
  }

  // ---------- Play videos straight from the episode cards ----------
  var cards = doc.querySelectorAll('.post-card');
  function enableCardVideo(card, id) {
    if (card.classList.contains('has-video')) return;
    var mediaLink = card.querySelector('.post-card-media');
    if (!mediaLink) return;
    var titleText = (card.querySelector('.post-card-title') || {}).textContent || '';
    card.classList.add('has-video');
    var img = mediaLink.querySelector('img');
    if (!img) {
      mediaLink.innerHTML = '';
      img = doc.createElement('img');
      img.alt = '';
      img.loading = 'lazy';
      mediaLink.appendChild(img);
    }
    setYtThumb(img, id);
    mediaLink.insertAdjacentHTML('beforeend', PLAY_ICON);
    mediaLink.removeAttribute('aria-hidden');
    mediaLink.removeAttribute('tabindex');
    mediaLink.setAttribute('role', 'button');
    mediaLink.setAttribute('aria-label', 'Play video: ' + titleText.trim());
    mediaLink.addEventListener('click', function (e) {
      e.preventDefault();
      var box = doc.createElement('div');
      box.className = 'post-card-media is-playing';
      box.appendChild(ytFrame(id));
      mediaLink.parentNode.replaceChild(box, mediaLink);
    });
  }
  var needFeed = [];
  for (var cIdx = 0; cIdx < cards.length; cIdx++) {
    var cImg = cards[cIdx].querySelector('.post-card-media img');
    var fromThumb = cImg ? ytId((cImg.getAttribute('src') || '').replace(/^.*\/vi\/([A-Za-z0-9_-]{11})\/.*$/, 'https://youtu.be/$1')) : null;
    if (fromThumb) enableCardVideo(cards[cIdx], fromThumb);
    else needFeed.push(cards[cIdx]);
  }
  // Posts with a pasted link (no YouTube thumbnail): look the video up in the blog's own feed
  if (needFeed.length && window.fetch && /^https?:$/.test(location.protocol)) {
    fetch('/feeds/posts/default?alt=json&max-results=50', { credentials: 'same-origin' })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        var entries = data && data.feed && data.feed.entry;
        if (!entries) return;
        var byUrl = {};
        for (var en = 0; en < entries.length; en++) {
          var content = (entries[en].content && entries[en].content.$t) || '';
          var fid = ytId(content);
          if (!fid) continue;
          var links2 = entries[en].link || [];
          for (var lk = 0; lk < links2.length; lk++) {
            if (links2[lk].rel === 'alternate') byUrl[links2[lk].href.replace(/^https?:/, '')] = fid;
          }
        }
        for (var nf = 0; nf < needFeed.length; nf++) {
          var cardLink = needFeed[nf].querySelector('.post-card-title a');
          var key = cardLink ? cardLink.href.replace(/^https?:/, '').split('?')[0] : '';
          if (byUrl[key]) enableCardVideo(needFeed[nf], byUrl[key]);
        }
      })
      .catch(function () {});
  }

  // Mobile menu
  var header = doc.getElementById('site-header');
  var toggle = doc.getElementById('nav-toggle');
  var drawer = doc.getElementById('site-nav');
  var desktop = window.matchMedia ? window.matchMedia('(min-width: 1024px)') : null;

  // Dimmed backdrop behind the open menu; tapping it closes the menu
  var backdrop = null;
  if (header) {
    backdrop = doc.createElement('div');
    backdrop.className = 'nav-backdrop';
    backdrop.setAttribute('aria-hidden', 'true');
    doc.body.appendChild(backdrop);
    backdrop.addEventListener('click', function () { setMenu(false); });
  }

  function setMenu(open) {
    if (!header || !toggle) return;
    if (open) {
      header.classList.add('nav-open');
      root.classList.add('nav-locked');
      // Safety net: if the header still isn't on screen, pin it to the top
      if (header.getBoundingClientRect().top < -1) header.classList.add('nav-pinned');
      if (backdrop) backdrop.classList.add('is-visible');
    } else {
      header.classList.remove('nav-open');
      header.classList.remove('nav-pinned');
      root.classList.remove('nav-locked');
      if (backdrop) backdrop.classList.remove('is-visible');
    }
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }

  if (header && toggle && drawer) {
    toggle.addEventListener('click', function () {
      setMenu(!header.classList.contains('nav-open'));
    });
    // Close after choosing a link (also covers same-page #anchors)
    drawer.addEventListener('click', function (e) {
      var t = e.target;
      while (t && t !== drawer) {
        if (t.tagName === 'A') { setMenu(false); return; }
        t = t.parentNode;
      }
    });
    doc.addEventListener('keydown', function (e) {
      if ((e.key === 'Escape' || e.key === 'Esc') && header.classList.contains('nav-open')) {
        setMenu(false);
        toggle.focus();
      }
    });
    window.addEventListener('pageshow', function () { setMenu(false); });
    if (desktop) {
      var onChange = function () { if (desktop.matches) setMenu(false); };
      if (desktop.addEventListener) desktop.addEventListener('change', onChange);
      else if (desktop.addListener) desktop.addListener(onChange);
    }
  }

  // ---------- Language menu (Google Translate) ----------
  // Choosing a language opens this page through Google Translate's own address
  // (<host>.translate.goog). Nothing loads from Google until a visitor picks a language.
  var LANGUAGES = [
    ['en', 'EN', 'English', 'English'],
    ['fr', 'FR', 'Français', 'French'],
    ['de', 'DE', 'Deutsch', 'German'],
    ['sw', 'SW', 'Kiswahili', 'Swahili'],
    ['ha', 'HA', 'Hausa', 'Hausa'],
    ['yo', 'YO', 'Yorùbá', 'Yoruba'],
    ['am', 'AM', 'አማርኛ', 'Amharic'],
    ['om', 'OM', 'Afaan Oromoo', 'Oromo'],
    ['pt', 'PT', 'Português', 'Portuguese'],
    ['ar', 'AR', 'العربية', 'Arabic'],
    ['zh-CN', '中文', '中文 (简体)', 'Chinese']
  ];
  var TRANSLATE_HOST = '.translate.goog';
  function originalPageUrl() {
    var h = location.hostname;
    if (h.slice(-TRANSLATE_HOST.length) !== TRANSLATE_HOST) return location.href;
    // "my--site-example-com" -> "my-site.example.com" ("--" stands for a real "-")
    var host = h.slice(0, -TRANSLATE_HOST.length).replace(/--/g, '\u0000').replace(/-/g, '.').replace(/\u0000/g, '-');
    var query = location.search.replace(/^\?/, '').split('&').filter(function (part) { return part && part.indexOf('_x_tr_') !== 0; }).join('&');
    return 'https://' + host + location.pathname + (query ? '?' + query : '') + location.hash;
  }
  function translatedUrl(code) {
    var a = doc.createElement('a');
    a.href = originalPageUrl();
    if (code === 'en') return a.href;
    var host = a.hostname.replace(/-/g, '--').replace(/\./g, '-') + TRANSLATE_HOST;
    var query = a.search.replace(/^\?/, '');
    var params = '_x_tr_sl=en&_x_tr_tl=' + code + '&_x_tr_hl=' + code + '&_x_tr_pto=wapp';
    return 'https://' + host + a.pathname + '?' + (query ? query + '&' : '') + params + a.hash;
  }
  var langBox = doc.getElementById('lang');
  var langToggle = doc.getElementById('lang-toggle');
  var langMenu = doc.getElementById('lang-menu');
  if (langBox && langToggle && langMenu) {
    var currentLang = (/[?&]_x_tr_tl=([^&#]+)/.exec(location.search) || [])[1] || 'en';
    var langCode = langToggle.querySelector('.lang-code');
    for (var lg = 0; lg < LANGUAGES.length; lg++) {
      var L = LANGUAGES[lg];
      var item = doc.createElement('a');
      item.className = 'lang-item' + (L[0] === currentLang ? ' is-current' : '');
      item.href = translatedUrl(L[0]);
      item.setAttribute('hreflang', L[0]);
      item.setAttribute('lang', L[0]);
      if (L[0] === currentLang) {
        item.setAttribute('aria-current', 'true');
        if (langCode) langCode.textContent = L[1];
      }
      var native = doc.createElement('span');
      native.className = 'lang-native';
      native.textContent = L[2];
      if (L[0] === 'ar') native.setAttribute('dir', 'rtl');
      var english = doc.createElement('span');
      english.className = 'lang-english';
      english.setAttribute('lang', 'en');
      english.textContent = L[3];
      item.appendChild(native);
      if (L[0] !== 'en') item.appendChild(english);
      langMenu.appendChild(item);
    }
    if (currentLang !== 'en') langBox.classList.add('is-translated');
    var langNote = doc.createElement('p');
    langNote.className = 'lang-note';
    langNote.textContent = 'Machine translation by Google';
    langMenu.appendChild(langNote);
    var setLang = function (open) {
      langMenu.hidden = !open;
      langToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      langBox.classList.toggle('is-open', open);
      if (open && header && header.classList.contains('nav-open')) setMenu(false);
    };
    langToggle.addEventListener('click', function (e) {
      e.stopPropagation();
      setLang(langMenu.hidden);
    });
    doc.addEventListener('click', function (e) {
      if (!langMenu.hidden && !langBox.contains(e.target)) setLang(false);
    });
    doc.addEventListener('keydown', function (e) {
      if ((e.key === 'Escape' || e.key === 'Esc') && !langMenu.hidden) {
        setLang(false);
        langToggle.focus();
      }
    });
    if (toggle) toggle.addEventListener('click', function () { setLang(false); });
  }

  // Shadow under the sticky header once the page scrolls
  if (header) {
    var ticking = false;
    var onScroll = function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        if (window.pageYOffset > 8) header.classList.add('is-scrolled');
        else header.classList.remove('is-scrolled');
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // Hero headline (River Musa Bold): one short line per row of the gadget,
  // coloured white / teal / amber. Without the script the lines stay white.
  var heroLines = doc.querySelector('.hero-lines');
  if (heroLines) {
    var lineText = htmlText(heroLines.innerHTML.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div)>/gi, '\n'))
      .split(/\n/).map(function (l) { return l.replace(/\u00a0/g, ' ').trim(); }).filter(Boolean).slice(0, 3);
    if (lineText.length) {
      heroLines.textContent = '';
      for (var hl = 0; hl < lineText.length; hl++) {
        var lineEl = doc.createElement('span');
        lineEl.className = 'hero-line hero-line-' + (hl + 1);
        lineEl.textContent = lineText[hl];
        heroLines.appendChild(lineEl);
        if (hl < lineText.length - 1) heroLines.appendChild(doc.createTextNode(' '));
      }
      heroLines.classList.add('is-split');
    }
  }

  // Card images: ask Blogger/YouTube for a 16:9 size instead of the full image or a 72px thumbnail
  var youtubeThumb = /^(https?:\/\/(img\.youtube\.com|i\.ytimg\.com)\/vi\/[^/]+\/)[a-z]*default\.jpg$/i;
  function cardImageSize(src) {
    if (googleImage.test(src)) {
      return src
        .replace(/\/s\d+(-[a-z]+)*\//i, '/w720-h405-c/')
        .replace(/\/w\d+-h\d+(-[a-z]+)*\//i, '/w720-h405-c/')
        .replace(/=s\d+(-[a-z]+)*$/i, '=w720-h405-c')
        .replace(/=w\d+-h\d+(-[a-z]+)*$/i, '=w720-h405-c');
    }
    if (youtubeThumb.test(src) && !/\/(maxres|hq)default\.jpg$/.test(src)) return src.replace(youtubeThumb, '$1hqdefault.jpg');
    return src;
  }
  var cardImgs = doc.querySelectorAll('img.js-resize');
  for (var c = 0; c < cardImgs.length; c++) {
    var src = cardImgs[c].getAttribute('src') || '';
    var sized = cardImageSize(src);
    if (sized !== src) cardImgs[c].setAttribute('src', sized);
  }

  // Dates: show "12 October 2026" style dates whatever the blog's timestamp format is
  function formatDate(timeEl) {
    var when = new Date(timeEl.getAttribute('datetime'));
    if (!isNaN(when.getTime())) {
      timeEl.textContent = when.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
    }
  }
  var dates = doc.querySelectorAll('time.js-date');
  for (var d = 0; d < dates.length; d++) formatDate(dates[d]);

  // Host card: a photo placed in the gadget's content replaces the microphone icon
  var hostImg = doc.querySelector('.host-role img');
  var avatar = doc.querySelector('.host-avatar');
  if (hostImg && avatar) {
    avatar.innerHTML = '';
    avatar.appendChild(hostImg);
  }

  // Share bar: an icon on every button (text stays for screen readers and on wide screens)
  var shareIcons = {
    facebook: socialIcons.facebook, x: socialIcons.x, linkedin: socialIcons.linkedin,
    whatsapp: socialIcons.whatsapp, telegram: socialIcons.telegram,
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    print: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.6" x2="15.4" y1="13.5" y2="17.5"/><line x1="15.4" x2="8.6" y1="6.5" y2="10.5"/>'
  };
  var shareItems = doc.querySelectorAll('.post-share a, .post-share button');
  for (var sh = 0; sh < shareItems.length; sh++) {
    var sb = shareItems[sh];
    var kind = sb.classList.contains('js-native-share') ? 'share' : sb.hasAttribute('data-copy-url') ? 'copy' : sb.classList.contains('js-print') ? 'print' : socialType(sb.getAttribute('href'));
    if (!shareIcons[kind]) continue;
    var sLabel = sb.textContent.trim();
    sb.classList.add('share-' + kind);
    sb.setAttribute('title', sLabel);
    sb.innerHTML = '<svg aria-hidden="true" class="share-icon" fill="none" height="18" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24" width="18">' + shareIcons[kind] + '</svg>';
    var sText = doc.createElement('span');
    sText.className = 'share-text';
    sText.textContent = kind === 'share' ? 'Share this episode' : sLabel;
    sb.appendChild(sText);
  }

  // Copy-link share button
  var copyBtns = doc.querySelectorAll('[data-copy-url]');
  for (var i = 0; i < copyBtns.length; i++) {
    copyBtns[i].addEventListener('click', function () {
      var btn = this;
      var url = btn.getAttribute('data-copy-url');
      var done = function () {
        var text = btn.querySelector('.share-text') || btn;
        var label = text.textContent;
        text.textContent = 'Copied';
        btn.classList.add('is-done');
        var toast = doc.createElement('div');
        toast.className = 'share-toast';
        toast.setAttribute('role', 'status');
        toast.textContent = 'Link copied';
        doc.body.appendChild(toast);
        setTimeout(function () {
          text.textContent = label;
          btn.classList.remove('is-done');
          if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done, function () { window.prompt('Copy this link:', url); });
      } else {
        window.prompt('Copy this link:', url);
      }
    });
  }

  // ---------- Newsletter signup (HTML gadget: title = heading, content = text + signup link or form) ----------
  var news = doc.getElementById('newsletter');
  var newsBox = news && news.querySelector('.widget-content');
  if (newsBox) {
    var ready = false;
    if (newsBox.querySelector('form, iframe')) {
      ready = true; // provider embed code (Mailchimp, Brevo, Kit, ...) is kept as it is
    } else {
      var signup = newsBox.querySelector('a[href]');
      var sHref = signup ? signup.getAttribute('href') : '';
      var substack = /^https?:\/\/([a-z0-9-]+)\.substack\.com/i.exec(sHref);
      if (substack) {
        // Substack's own signup box (email field + subscribe button)
        var frame = doc.createElement('iframe');
        frame.src = 'https://' + substack[1] + '.substack.com/embed';
        frame.title = 'Newsletter signup';
        frame.className = 'newsletter-frame';
        frame.setAttribute('frameborder', '0');
        frame.setAttribute('scrolling', 'no');
        signup.parentNode.replaceChild(frame, signup);
        ready = true;
      } else if (signup) {
        if (/^mailto:/i.test(sHref) && sHref.indexOf('subject=') < 0) {
          signup.setAttribute('href', sHref + (sHref.indexOf('?') < 0 ? '?' : '&') + 'subject=Subscribe');
        } else if (/^https?:/i.test(sHref)) {
          signup.setAttribute('target', '_blank');
          signup.setAttribute('rel', 'noopener');
        }
        signup.className = 'btn btn-primary newsletter-btn';
        // A link alone in a paragraph becomes the button row
        if (signup.parentNode !== newsBox && signup.parentNode.textContent.trim() === signup.textContent.trim()) {
          signup.parentNode.className = 'newsletter-action';
        }
        ready = true;
      }
    }
    if (ready) news.classList.add('has-signup');
  }

  // ---------- Episode cards from the blog's own feed (related episodes, 404 page) ----------
  function feedEntries(url) {
    return fetch(url, { credentials: 'same-origin' })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) { return (data && data.feed && data.feed.entry) || []; })
      .catch(function () { return []; });
  }
  // Text of an HTML string without loading its images or running anything
  function htmlText(html) {
    if (window.DOMParser) return new DOMParser().parseFromString(html, 'text/html').body.textContent || '';
    return html.replace(/<[^>]*>/g, ' ');
  }
  function feedPost(entry) {
    var url = '';
    var links3 = entry.link || [];
    for (var k = 0; k < links3.length; k++) if (links3[k].rel === 'alternate') url = links3[k].href;
    var content = (entry.content && entry.content.$t) || (entry.summary && entry.summary.$t) || '';
    var img = /<img[^>]+src=["']([^"']+)["']/i.exec(content);
    var labels = (entry.category || []).map(function (c) { return c.term; });
    var plain = htmlText(content.replace(/<br\s*\/?>|<\/(p|div|h\d|li)>/gi, ' '));
    return {
      url: url,
      title: (entry.title && entry.title.$t) || 'Untitled post',
      date: entry.published && entry.published.$t,
      label: labels[0] || '',
      labels: labels,
      text: plain.replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim(),
      video: ytId(content),
      image: img ? img[1] : (entry.media$thumbnail ? entry.media$thumbnail.url : '')
    };
  }
  function buildCard(post) {
    var card = doc.createElement('article');
    card.className = 'post-card';
    var media = doc.createElement('a');
    media.className = 'post-card-media';
    media.href = post.url;
    media.setAttribute('aria-hidden', 'true');
    media.setAttribute('tabindex', '-1');
    if (post.image || post.video) {
      var pic = doc.createElement('img');
      pic.alt = '';
      pic.loading = 'lazy';
      if (post.video) setYtThumb(pic, post.video);
      else pic.src = cardImageSize(post.image);
      media.appendChild(pic);
    } else {
      media.innerHTML = '<span class="post-card-placeholder"><svg aria-hidden="true" fill="none" height="40" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" viewBox="0 0 24 24" width="40"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="23"/><line x1="8" x2="16" y1="23" y2="23"/></svg></span>';
    }
    card.appendChild(media);
    var body = doc.createElement('div');
    body.className = 'post-card-body';
    if (post.label) {
      var labels = doc.createElement('div');
      labels.className = 'post-card-labels';
      var badge = doc.createElement('a');
      badge.className = 'badge';
      badge.href = '/search/label/' + encodeURIComponent(post.label);
      badge.textContent = post.label;
      labels.appendChild(badge);
      body.appendChild(labels);
    }
    var h = doc.createElement('h3');
    h.className = 'post-card-title';
    var a = doc.createElement('a');
    a.href = post.url;
    a.textContent = post.title;
    h.appendChild(a);
    body.appendChild(h);
    if (post.text) {
      var ex = doc.createElement('p');
      ex.className = 'post-card-excerpt';
      ex.textContent = post.text.length > 150 ? post.text.slice(0, 150).replace(/\s+\S*$/, '') + '\u2026' : post.text;
      body.appendChild(ex);
    }
    if (post.date) {
      var meta = doc.createElement('div');
      meta.className = 'post-card-meta';
      var t = doc.createElement('time');
      t.setAttribute('datetime', post.date);
      formatDate(t);
      meta.appendChild(t);
      body.appendChild(meta);
    }
    var more = doc.createElement('a');
    more.className = 'read-more';
    more.href = post.url;
    more.textContent = 'Read more';
    more.insertAdjacentHTML('beforeend', '<span class="sr-only">: </span>');
    more.lastChild.appendChild(doc.createTextNode(post.title));
    body.appendChild(more);
    card.appendChild(body);
    return card;
  }
  function cardGrid(posts, className) {
    var grid = doc.createElement('div');
    grid.className = className;
    for (var r = 0; r < posts.length; r++) {
      var card = buildCard(posts[r]);
      grid.appendChild(card);
      if (posts[r].video) enableCardVideo(card, posts[r].video);
    }
    return grid;
  }

  // ---------- Homepage extras (only where the homepage sections are shown) ----------
  var heroEl = doc.querySelector('.hero');
  var isHome = !!heroEl && getComputedStyle(heroEl).display !== 'none';
  var canFeed = window.fetch && /^https?:$/.test(location.protocol);
  // Lines typed into an HTML gadget: one item per line, "#" lines are notes and are skipped
  function gadgetLines(box) {
    return htmlText(box.innerHTML.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h\d)>/gi, '\n')).split(/\n/).map(function (l) { return l.replace(/ /g, ' ').trim(); }).filter(function (l) { return l && l.charAt(0) !== '#'; });
  }
  function splitBar(line) { return line.split('|').map(function (x) { return x.trim(); }); }
  function el(tag, cls, text) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // ---------- River Musa Bold touches ----------
  // Tilted teal bands: one pillar word per line of the "Band words" gadget (band 1, 2, 3);
  // a line with just "-" (or a missing line) hides that band.
  var bandBox = doc.querySelector('#band-words .widget-content');
  if (bandBox) {
    var bandWords = gadgetLines(bandBox);
    [].forEach.call(doc.querySelectorAll('.band[data-band]'), function (band) {
      var word = bandWords[parseInt(band.getAttribute('data-band'), 10) - 1];
      var wordEl = band.querySelector('.band-word');
      word = word ? word.split('|')[0].trim() : '';
      if (word && !/^[-–—]+$/.test(word) && wordEl) wordEl.textContent = word;
      else band.hidden = true;
    });
  }
  // Excerpts on cards: drop pasted video and web addresses
  [].forEach.call(doc.querySelectorAll('.post-card-excerpt'), function (ex) {
    var clean = ex.textContent.replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
    if (clean) ex.textContent = clean; else ex.parentNode.removeChild(ex);
  });
  // Amber tags on the homepage's first page: "Today" on posts published today,
  // "New episode" on the newest post
  if (isHome && !/updated-(max|min)=|[?&]start=/.test(location.search)) {
    var firstCards = doc.querySelectorAll('#episodes .post-grid > .post-card');
    var todayKey = new Date().toDateString();
    [].forEach.call(firstCards, function (card, idx) {
      var when = card.querySelector('time[datetime]');
      var isToday = when && new Date(when.getAttribute('datetime')).toDateString() === todayKey;
      if (!isToday && idx > 0) return;
      var media = card.querySelector('.post-card-media');
      if (media) media.appendChild(el('span', 'tag-amber card-flag', isToday ? 'Today' : 'New episode'));
    });
    // The hero's amber tag links to the newest post when it says "new episode" or "latest"
    var heroTag = doc.querySelector('.hero-tag');
    var newest = firstCards[0] && firstCards[0].querySelector('.post-card-title a');
    if (heroTag && newest && /new|latest|neu/i.test(heroTag.textContent) && !heroTag.querySelector('a')) {
      var tagLink = el('a', null, heroTag.textContent);
      tagLink.href = newest.href;
      heroTag.textContent = '';
      heroTag.appendChild(tagLink);
    }
  }
  // Footer: the header's tagline in teal, and the show's handle from the first social link
  var footTag = doc.querySelector('.footer-tagline');
  var headTag = doc.querySelector('.brand-tagline');
  if (footTag && headTag && headTag.textContent.trim()) footTag.textContent = headTag.textContent.trim();
  var footHandle = doc.querySelector('.footer-handle');
  if (footHandle) {
    var socialLinks = doc.querySelectorAll('#footer-connect a[href]');
    for (var sh = 0; sh < socialLinks.length; sh++) {
      var hm = /(?:youtube\.com|tiktok\.com|threads\.net)\/@([\w.\-]+)|(?:instagram\.com|x\.com|twitter\.com)\/([\w.]+)\/?$/i.exec(socialLinks[sh].getAttribute('href'));
      var handle = hm && (hm[1] || hm[2]);
      if (handle && !/^(p|reel|explore|channel|c|user|share|intent|home)$/i.test(handle)) {
        footHandle.textContent = '@' + handle;
        footHandle.hidden = false;
        break;
      }
    }
  }
  function labelFromUrl(href) {
    // "/search/label/News", a full blog address with it, or just "News" (Blogger may save it as "http://News")
    var bare = /^https?:\/\/([^/?#.]+)\/?$/i.exec(href || '');
    if (bare) return bare[1];
    var h = (href || '').replace(/^https?:\/\/[^/]*/i, '');
    var m = /\/search\/label\/([^?#]+)/.exec(h);
    var raw = m ? m[1] : h.replace(/^\/+|\/+$/g, '');
    try { return decodeURIComponent(raw.replace(/\+/g, ' ')); } catch (err) { return raw; }
  }
  function smallImage(src, size) {
    return googleImage.test(src) ? src.replace(/\/(s|w)\d+[^/]*\//i, '/s' + size + '-c/').replace(/=(s|w)\d+[^/]*$/i, '=s' + size + '-c') : src;
  }

  // World clock (HTML gadget: cities separated by commas or new lines; "City (Area/Zone)" for others)
  var CITY_ZONES = {
    'nairobi': 'Africa/Nairobi', 'mombasa': 'Africa/Nairobi', 'kampala': 'Africa/Kampala', 'kigali': 'Africa/Kigali', 'dar es salaam': 'Africa/Dar_es_Salaam',
    'dodoma': 'Africa/Dar_es_Salaam', 'addis ababa': 'Africa/Addis_Ababa', 'mogadishu': 'Africa/Mogadishu', 'khartoum': 'Africa/Khartoum', 'juba': 'Africa/Juba',
    'lagos': 'Africa/Lagos', 'abuja': 'Africa/Lagos', 'accra': 'Africa/Accra', 'dakar': 'Africa/Dakar', 'abidjan': 'Africa/Abidjan', 'kinshasa': 'Africa/Kinshasa',
    'luanda': 'Africa/Luanda', 'lusaka': 'Africa/Lusaka', 'harare': 'Africa/Harare', 'maputo': 'Africa/Maputo', 'johannesburg': 'Africa/Johannesburg',
    'pretoria': 'Africa/Johannesburg', 'cape town': 'Africa/Johannesburg', 'cairo': 'Africa/Cairo', 'casablanca': 'Africa/Casablanca', 'tunis': 'Africa/Tunis',
    'algiers': 'Africa/Algiers', 'berlin': 'Europe/Berlin', 'frankfurt': 'Europe/Berlin', 'munich': 'Europe/Berlin', 'hamburg': 'Europe/Berlin',
    'cologne': 'Europe/Berlin', 'london': 'Europe/London', 'paris': 'Europe/Paris', 'brussels': 'Europe/Brussels', 'amsterdam': 'Europe/Amsterdam',
    'zurich': 'Europe/Zurich', 'vienna': 'Europe/Vienna', 'rome': 'Europe/Rome', 'madrid': 'Europe/Madrid', 'lisbon': 'Europe/Lisbon', 'stockholm': 'Europe/Stockholm',
    'new york': 'America/New_York', 'washington': 'America/New_York', 'toronto': 'America/Toronto', 'dubai': 'Asia/Dubai', 'beijing': 'Asia/Shanghai',
    'shanghai': 'Asia/Shanghai', 'hong kong': 'Asia/Hong_Kong', 'delhi': 'Asia/Kolkata', 'mumbai': 'Asia/Kolkata', 'tokyo': 'Asia/Tokyo', 'sydney': 'Australia/Sydney'
  };
  var clockSection = doc.getElementById('worldclock');
  var clockGadget = clockSection && clockSection.querySelector('.widget');
  if (isHome && clockGadget && window.Intl) {
    var clockBox = clockGadget.querySelector('.widget-content');
    var cityList = gadgetLines(clockBox).join(',').split(',').map(function (c) { return c.trim(); }).filter(Boolean);
    var clocks = [];
    for (var ci = 0; ci < cityList.length && clocks.length < 6; ci++) {
      var mz = /^(.*?)\s*\(([A-Za-z_]+\/[A-Za-z_\/]+)\)$/.exec(cityList[ci]);
      var cityName = mz ? mz[1] : cityList[ci];
      var zone = mz ? mz[2] : CITY_ZONES[cityName.toLowerCase()];
      if (!zone) continue;
      try { new Intl.DateTimeFormat('en-GB', { timeZone: zone }).format(new Date()); } catch (err) { continue; }
      clocks.push({ name: cityName, zone: zone });
    }
    if (clocks.length) {
      var clockRow = el('div', 'clock-row');
      var clockTitle = clockGadget.querySelector('.title');
      if (clockTitle) clockRow.appendChild(el('p', 'clock-title', clockTitle.textContent));
      var clockCells = [];
      for (var cc = 0; cc < clocks.length; cc++) {
        var cell = el('div', 'clock-city');
        var icon = el('span', 'clock-icon');
        icon.setAttribute('aria-hidden', 'true');
        var nm = el('span', 'clock-name', clocks[cc].name);
        var tm = el('span', 'clock-time');
        var dy = el('span', 'clock-day');
        cell.appendChild(icon); cell.appendChild(nm); cell.appendChild(tm); cell.appendChild(dy);
        clockRow.appendChild(cell);
        clockCells.push({ icon: icon, time: tm, day: dy, zone: clocks[cc].zone });
      }
      var SUN = '<svg fill="none" height="14" stroke="currentColor" stroke-linecap="round" stroke-width="2" viewBox="0 0 24 24" width="14"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
      var MOON = '<svg fill="none" height="14" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24" width="14"><path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/></svg>';
      var tick = function () {
        var now = new Date();
        for (var t = 0; t < clockCells.length; t++) {
          var c = clockCells[t];
          c.time.textContent = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: c.zone }).format(now);
          c.day.textContent = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: c.zone }).format(now);
          var hour = parseInt(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: c.zone }).format(now), 10);
          var day = hour >= 6 && hour < 18;
          if (c.icon.getAttribute('data-day') !== String(day)) { c.icon.innerHTML = day ? SUN : MOON; c.icon.setAttribute('data-day', String(day)); }
        }
      };
      tick();
      setInterval(tick, 20000);
      clockBox.parentNode.replaceChild(clockRow, clockBox);
      clockSection.classList.add('has-items');
    }
  }

  // Featured episode: the newest post labelled "Featured"
  var featuredSection = doc.getElementById('featured');
  if (isHome && featuredSection && canFeed) {
    feedEntries('/feeds/posts/default/-/Featured?alt=json&max-results=1').then(function (entries) {
      if (!entries.length) return;
      var post = feedPost(entries[0]);
      var box = el('article', 'feature-card');
      var media = el('div', 'feature-media');
      if (post.video) media.appendChild(makeVideo(post.video, post.title));
      else if (post.image) { var fi = el('img'); fi.alt = ''; fi.src = cardImageSize(post.image); media.appendChild(fi); }
      else media.innerHTML = '<span class="post-card-placeholder"><svg aria-hidden="true" fill="none" height="48" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" viewBox="0 0 24 24" width="48"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/></svg></span>';
      box.appendChild(media);
      var body = el('div', 'feature-body');
      var top = el('div', 'feature-top');
      top.appendChild(el('span', 'feature-eyebrow', 'Featured episode'));
      var topic = post.labels.filter(function (l) { return l !== 'Featured'; })[0];
      if (topic) { var fb = el('a', 'badge', topic); fb.href = '/search/label/' + encodeURIComponent(topic); top.appendChild(fb); }
      body.appendChild(top);
      var h = el('h2', 'feature-title'); var ha = el('a', '', post.title); ha.href = post.url; h.appendChild(ha); body.appendChild(h);
      if (post.text) body.appendChild(el('p', 'feature-text', post.text.length > 220 ? post.text.slice(0, 217).replace(/\s+\S*$/, '') + '…' : post.text));
      var meta = el('div', 'feature-meta');
      if (post.date) { var ft = el('time'); ft.setAttribute('datetime', post.date); formatDate(ft); meta.appendChild(ft); }
      var go = el('a', 'btn btn-primary feature-btn', post.video ? 'Watch the episode' : 'Read the episode'); go.href = post.url;
      meta.appendChild(go);
      body.appendChild(meta);
      box.appendChild(body);
      doc.getElementById('featured-box').appendChild(box);
      featuredSection.classList.add('has-items');
    });
  }

  // Numbers band (HTML gadget: "number | label" per line; counts up when it comes into view)
  var numbersSection = doc.getElementById('numbers');
  var numbersGadget = numbersSection && numbersSection.querySelector('.widget');
  if (isHome && numbersGadget) {
    var numBox = numbersGadget.querySelector('.widget-content');
    var stats = gadgetLines(numBox).map(splitBar).filter(function (p) { return p.length >= 2 && /\d/.test(p[0]); }).slice(0, 6);
    if (stats.length) {
      var numGrid = el('div', 'numbers-grid');
      var counters = [];
      for (var ni = 0; ni < stats.length; ni++) {
        var mnum = /^(\D*)([\d.,]+)(.*)$/.exec(stats[ni][0]);
        var cellN = el('div', 'numbers-item');
        var big = el('span', 'numbers-value', stats[ni][0]);
        cellN.appendChild(big);
        cellN.appendChild(el('span', 'numbers-label', stats[ni][1]));
        numGrid.appendChild(cellN);
        if (mnum) counters.push({ node: big, pre: mnum[1], target: parseFloat(mnum[2].replace(/,/g, '')), decimals: (mnum[2].split('.')[1] || '').length, comma: mnum[2].indexOf(',') >= 0, post: mnum[3] });
      }
      numBox.parentNode.replaceChild(numGrid, numBox);
      numbersSection.classList.add('has-items');
      var showNumber = function (c, v) {
        var str = v.toFixed(c.decimals);
        if (c.comma) str = str.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        c.node.textContent = c.pre + str + c.post;
      };
      var countUp = function () {
        var start = null;
        var step = function (ts) {
          if (start === null) start = ts;
          var k = Math.min(1, (ts - start) / 1400);
          var ease = 1 - Math.pow(1 - k, 3);
          for (var u = 0; u < counters.length; u++) showNumber(counters[u], counters[u].target * ease);
          if (k < 1) window.requestAnimationFrame(step);
        };
        window.requestAnimationFrame(step);
      };
      if (!reduceMotion && 'IntersectionObserver' in window && counters.length) {
        for (var z = 0; z < counters.length; z++) showNumber(counters[z], 0);
        var seen = new IntersectionObserver(function (items) {
          if (items[0].isIntersecting) { seen.disconnect(); countUp(); }
        }, { threshold: 0.4 });
        seen.observe(numGrid);
      }
    }
  }

  // Sections from labels (Link List: name = heading, address = /search/label/Name)
  var labelSections = doc.getElementById('label-sections');
  var labelOut = doc.getElementById('label-sections-out');
  if (isHome && labelSections && labelOut && canFeed) {
    var sectionLinks = labelSections.querySelectorAll('.widget-content li a');
    var blocks = [];
    for (var ls = 0; ls < sectionLinks.length; ls++) {
      var lname = labelFromUrl(sectionLinks[ls].getAttribute('href'));
      if (!lname) continue;
      var block = el('div', 'label-block');
      block.hidden = true;
      labelOut.appendChild(block);
      blocks.push({ el: block, heading: sectionLinks[ls].textContent.trim() || lname, label: lname });
    }
    blocks.forEach(function (b) {
      feedEntries('/feeds/posts/default/-/' + encodeURIComponent(b.label) + '?alt=json&max-results=3').then(function (entries) {
        if (!entries.length) return;
        var head = el('div', 'section-head');
        head.appendChild(el('h2', 'section-title', b.heading));
        var all = el('a', 'label-all', 'See all'); all.href = '/search/label/' + encodeURIComponent(b.label);
        all.insertAdjacentHTML('beforeend', ' <svg aria-hidden="true" fill="none" height="16" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4" viewBox="0 0 24 24" width="16"><line x1="5" x2="19" y1="12" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>');
        head.appendChild(all);
        b.el.appendChild(head);
        b.el.appendChild(cardGrid(entries.map(feedPost), 'post-grid'));
        b.el.hidden = false;
        labelSections.classList.add('has-items');
      });
    });
    var lsGadget = labelSections.querySelector('.label-sections-section');
    if (lsGadget) lsGadget.hidden = true;
  }

  // Rankings and data tables (HTML gadgets in the "Rankings" and "Data tables" areas of Layout)
  var insights = doc.getElementById('insights');
  if (isHome && insights) {
    var INFO_LINE = /^(Updated|Note|Link|Columns)\s*:\s*/i;
    var extras = function (lines) {
      var out = { rows: [], updated: '', note: '', link: null, columns: null };
      lines.forEach(function (line) {
        var m = INFO_LINE.exec(line);
        if (!m) { out.rows.push(splitBar(line)); return; }
        var rest = line.slice(m[0].length);
        var key = m[1].toLowerCase();
        if (key === 'updated') out.updated = rest;
        else if (key === 'note') out.note = rest;
        else if (key === 'columns') out.columns = splitBar(rest);
        else { var lp = splitBar(rest); out.link = lp.length > 1 ? { text: lp[0], href: lp[1] } : { text: 'See the rest', href: lp[0] }; }
      });
      return out;
    };
    var cardHead = function (gadget, iconSvg) {
      var t = gadget.querySelector('.title');
      var parts = t ? splitBar(t.textContent) : [];
      var head = el('div', 'insight-head');
      if (iconSvg) { var ic = el('span', 'insight-icon'); ic.setAttribute('aria-hidden', 'true'); ic.innerHTML = iconSvg; head.appendChild(ic); }
      var txt = el('div', 'insight-headtext');
      if (parts[0]) txt.appendChild(el('h2', 'insight-title', parts[0]));
      if (parts[1]) txt.appendChild(el('p', 'insight-sub', parts[1]));
      head.appendChild(txt);
      return head;
    };
    var cardFoot = function (info) {
      if (!info.updated && !info.link) return null;
      var foot = el('div', 'insight-foot');
      foot.appendChild(el('span', 'insight-updated', info.updated ? 'Updated: ' + info.updated : ''));
      if (info.link && info.link.href) {
        var a = el('a', 'insight-more', info.link.text); a.href = info.link.href;
        a.insertAdjacentHTML('beforeend', ' <svg aria-hidden="true" fill="none" height="14" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4" viewBox="0 0 24 24" width="14"><polyline points="9 18 15 12 9 6"/></svg>');
        foot.appendChild(a);
      }
      return foot;
    };
    var TROPHY = '<svg fill="none" height="24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9" viewBox="0 0 24 24" width="24"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>';
    var CHART = '<svg fill="none" height="24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9" viewBox="0 0 24 24" width="24"><polyline points="3 17 9 11 13 15 21 7"/><polyline points="15 7 21 7 21 13"/></svg>';
    var anyInsight = false;
    // Rankings: Name | Value | Detail | Photo | Link
    [].forEach.call(insights.querySelectorAll('#rankings .widget'), function (gadget) {
      var content = gadget.querySelector('.widget-content');
      if (!content) return;
      var info = extras(gadgetLines(content));
      var rows = info.rows.filter(function (r) { return r[0] && r.length >= 2; });
      if (!rows.length) { gadget.hidden = true; return; }
      var card = el('div', 'insight-card ranking');
      card.appendChild(cardHead(gadget, TROPHY));
      var list = el('ol', 'ranking-list');
      rows.forEach(function (r, idx) {
        var li = el('li', 'ranking-row');
        var inner = r[4] ? el('a', 'ranking-link') : el('div', 'ranking-link');
        if (r[4]) inner.href = r[4];
        inner.appendChild(el('span', 'ranking-pos', '#' + (idx + 1)));
        var ph = el('span', 'ranking-photo');
        if (r[3]) { var pimg = el('img'); pimg.alt = ''; pimg.loading = 'lazy'; pimg.src = smallImage(r[3], 160); ph.appendChild(pimg); }
        else ph.textContent = r[0].split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase();
        inner.appendChild(ph);
        var who = el('span', 'ranking-who');
        who.appendChild(el('span', 'ranking-name', r[0]));
        who.appendChild(el('span', 'ranking-value', r[1]));
        if (r[2]) who.appendChild(el('span', 'ranking-detail', r[2]));
        inner.appendChild(who);
        li.appendChild(inner);
        list.appendChild(li);
      });
      card.appendChild(list);
      var f1 = cardFoot(info); if (f1) card.appendChild(f1);
      content.parentNode.replaceChild(card, content);
      var t1 = gadget.querySelector('.title'); if (t1) t1.hidden = true;
      anyInsight = true;
    });
    // Data tables: Name | Change | Link   (+ green up, - red down)
    [].forEach.call(insights.querySelectorAll('#data-tables .widget'), function (gadget) {
      var content = gadget.querySelector('.widget-content');
      if (!content) return;
      var info = extras(gadgetLines(content));
      var rows = info.rows.filter(function (r) { return r[0] && r.length >= 2; });
      if (!rows.length) { gadget.hidden = true; return; }
      var card = el('div', 'insight-card datatable');
      card.appendChild(cardHead(gadget, CHART));
      if (info.updated) card.querySelector('.insight-headtext').appendChild(el('p', 'insight-sub', 'Updated: ' + info.updated));
      var table = el('table', 'data-table');
      if (info.columns) {
        var thead = el('thead'); var hr = el('tr');
        hr.appendChild(el('th', '', info.columns[0] || ''));
        hr.appendChild(el('th', 'data-num', info.columns[1] || ''));
        thead.appendChild(hr); table.appendChild(thead);
      }
      var tbody = el('tbody');
      rows.forEach(function (r) {
        var tr = el('tr');
        var nameCell = el('td', 'data-name');
        if (r[2]) {
          var na = el('a', '', r[0]); na.href = r[2];
          na.insertAdjacentHTML('beforeend', ' <svg aria-hidden="true" fill="none" height="13" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.6" viewBox="0 0 24 24" width="13"><polyline points="9 18 15 12 9 6"/></svg>');
          nameCell.appendChild(na);
        } else nameCell.textContent = r[0];
        tr.appendChild(nameCell);
        var raw = r[1];
        var dir = /^[+▲↑]/.test(raw) ? 'up' : /^[-−–▼↓]/.test(raw) ? 'down' : 'flat';
        var valCell = el('td', 'data-num data-' + dir);
        if (dir !== 'flat') {
          var arrow = el('span', 'data-arrow', dir === 'up' ? '▲' : '▼');
          arrow.setAttribute('aria-hidden', 'true');
          valCell.appendChild(arrow);
          valCell.appendChild(el('span', 'sr-only', dir === 'up' ? 'up ' : 'down '));
        }
        valCell.appendChild(doc.createTextNode(raw.replace(/^[+\-−–▲▼↑↓]\s*/, '')));
        tr.appendChild(valCell);
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      card.appendChild(table);
      if (info.note) card.appendChild(el('p', 'data-note', 'Note: ' + info.note));
      if (info.link) { var f2 = cardFoot({ link: info.link }); if (f2) card.appendChild(f2); }
      content.parentNode.replaceChild(card, content);
      var t2 = gadget.querySelector('.title'); if (t2) t2.hidden = true;
      anyInsight = true;
    });
    ['rankings', 'data-tables'].forEach(function (id) {
      var area = doc.getElementById(id);
      if (area && !area.querySelector('.insight-card')) area.hidden = true;
    });
    if (anyInsight) insights.classList.add('has-items');
  }

  // ---------- Post extras: reading time, reading progress bar ----------
  var readPost = doc.querySelector('.pt-item .post-single');
  if (readPost) {
    var readBody = readPost.querySelector('.post-body');
    var readMeta = readPost.querySelector('.post-meta');
    if (readBody && readMeta) {
      var words = (readBody.innerText || readBody.textContent).split(/\s+/).filter(Boolean).length;
      if (words > 60) {
        readMeta.appendChild(el('span', 'sep')).setAttribute('aria-hidden', 'true');
        readMeta.appendChild(el('span', 'read-time', Math.max(1, Math.round(words / 200)) + ' min read'));
      }
    }
    if (readBody) {
      var bar = el('div', 'read-progress');
      bar.setAttribute('aria-hidden', 'true');
      doc.body.appendChild(bar);
      var barTick = false;
      var updateBar = function () {
        barTick = false;
        var r = readBody.getBoundingClientRect();
        var total = r.height - window.innerHeight * 0.6;
        var done = Math.min(1, Math.max(0, (-r.top + window.innerHeight * 0.3) / Math.max(1, total)));
        bar.style.transform = 'scaleX(' + done.toFixed(3) + ')';
      };
      window.addEventListener('scroll', function () { if (!barTick) { barTick = true; window.requestAnimationFrame(updateBar); } }, { passive: true });
      updateBar();
    }
  }

  // Back-to-top button (appears after scrolling down)
  var toTop = el('button', 'to-top');
  toTop.type = 'button';
  toTop.setAttribute('aria-label', 'Back to top');
  toTop.innerHTML = '<svg aria-hidden="true" fill="none" height="20" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4" viewBox="0 0 24 24" width="20"><polyline points="18 15 12 9 6 15"/></svg>';
  toTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); });
  doc.body.appendChild(toTop);
  var topTick = false;
  window.addEventListener('scroll', function () {
    if (topTick) return;
    topTick = true;
    window.requestAnimationFrame(function () { toTop.classList.toggle('is-visible', window.pageYOffset > 700); topTick = false; });
  }, { passive: true });

  // ---------- Support box under each post (HTML gadget: title = heading, content = text + links) ----------
  // First link = teal button with a heart, second link = outlined button. With no link,
  // the button uses the donation link from the footer's "Support the Show" list.
  var supportPost = doc.querySelector('.pt-item .post-single');
  var supportGadget = doc.querySelector('#support-wrap .widget');
  if (supportPost && supportGadget) {
    var supportContent = supportGadget.querySelector('.widget-content');
    var supportLinks = supportContent ? [].slice.call(supportContent.querySelectorAll('a[href]')) : [];
    if (!supportLinks.length) {
      var footerLinks = doc.querySelectorAll('#footer-actions .widget-content a[href]');
      for (var fl = 0; fl < footerLinks.length; fl++) {
        if (socialType(footerLinks[fl].getAttribute('href')) === 'donate') {
          var borrowed = doc.createElement('a');
          borrowed.href = footerLinks[fl].getAttribute('href');
          borrowed.textContent = 'Support the Show';
          supportContent.appendChild(borrowed);
          supportLinks.push(borrowed);
          break;
        }
      }
    }
    if (supportLinks.length && supportContent && supportContent.textContent.trim()) {
      var supportButtons = doc.createElement('div');
      supportButtons.className = 'support-buttons';
      for (var sl2 = 0; sl2 < supportLinks.length && sl2 < 2; sl2++) {
        var sLink = supportLinks[sl2];
        var sParent = sLink.parentNode;
        sLink.className = 'btn ' + (sl2 === 0 ? 'btn-primary support-btn' : 'support-btn support-btn-outline');
        if (/^https?:/i.test(sLink.getAttribute('href')) && sLink.hostname !== location.hostname) {
          sLink.setAttribute('target', '_blank');
          sLink.setAttribute('rel', 'noopener');
        }
        if (sl2 === 0) sLink.insertAdjacentHTML('afterbegin', '<svg aria-hidden="true" fill="none" height="18" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" viewBox="0 0 24 24" width="18">' + socialIcons.donate + '</svg>');
        supportButtons.appendChild(sLink);
        // drop the paragraph the link came from if nothing else is left in it
        if (sParent !== supportContent && sParent.parentNode && !sParent.textContent.trim()) sParent.parentNode.removeChild(sParent);
      }
      supportContent.appendChild(supportButtons);
      var supportBox = doc.createElement('aside');
      supportBox.className = 'support-box';
      supportBox.setAttribute('aria-label', 'Support the show');
      supportBox.innerHTML = '<span class="support-icon" aria-hidden="true"><svg fill="none" height="22" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24" width="22">' + socialIcons.donate + '</svg></span>';
      var supportInner = doc.createElement('div');
      supportInner.className = 'support-inner';
      var supportTitle = supportGadget.querySelector('.title');
      if (supportTitle) {
        var sHead = doc.createElement('h2');
        sHead.className = 'support-title';
        sHead.textContent = supportTitle.textContent;
        supportInner.appendChild(sHead);
      }
      supportInner.appendChild(supportContent);
      supportBox.appendChild(supportInner);
      var supportAfter = supportPost.querySelector('.post-share') || supportPost.querySelector('.post-body');
      supportAfter.parentNode.insertBefore(supportBox, supportAfter.nextSibling);
    }
  }

  // ---------- Related episodes under a post (same label first, then the newest posts) ----------
  var postArticle = doc.querySelector('.pt-item .post-single');
  if (postArticle && window.fetch && /^https?:$/.test(location.protocol)) {
    var here = location.href.split(/[?#]/)[0].replace(/^https?:/, '');
    var firstLabel = postArticle.querySelector('.post-labels a');
    var labelName = firstLabel ? firstLabel.textContent.trim() : '';
    var picked = [];
    var seen = {};
    seen[here] = true;
    var take = function (entries) {
      for (var e = 0; e < entries.length && picked.length < 3; e++) {
        var post = feedPost(entries[e]);
        var key = post.url.replace(/^https?:/, '');
        if (!post.url || seen[key]) continue;
        seen[key] = true;
        picked.push(post);
      }
    };
    var byLabel = labelName
      ? feedEntries('/feeds/posts/default/-/' + encodeURIComponent(labelName) + '?alt=json&max-results=7')
      : Promise.resolve([]);
    byLabel.then(function (entries) {
      take(entries);
      var sameLabel = picked.length;
      if (picked.length >= 3) return sameLabel;
      return feedEntries('/feeds/posts/default?alt=json&max-results=7').then(function (recent) {
        take(recent);
        return sameLabel;
      });
    }).then(function (sameLabel) {
      if (!picked.length) return;
      var section = doc.createElement('section');
      section.className = 'related';
      var heading = doc.createElement('h2');
      heading.className = 'related-title';
      heading.textContent = sameLabel === picked.length && labelName ? 'More on ' + labelName : 'More episodes';
      section.appendChild(heading);
      section.appendChild(cardGrid(picked, 'post-grid related-grid'));
      var share = postArticle.querySelector('.support-box') || postArticle.querySelector('.post-share') || postArticle.querySelector('.post-body');
      share.parentNode.insertBefore(section, share.nextSibling);
    });
  }

  // ---------- "Page not found": a video (HTML gadget) and the newest episodes ----------
  var nfExtra = doc.querySelector('.pt-error_page #notfound-extra');
  if (nfExtra) {
    var nfGadget = nfExtra.querySelector('.widget');
    var nfBox = nfGadget && nfGadget.querySelector('.widget-content');
    var nfId = nfBox ? findVideoId(nfBox) : null;
    if (nfId) {
      var nfTitle = nfGadget.querySelector('.title');
      nfBox.innerHTML = '';
      nfBox.appendChild(makeVideo(nfId, nfTitle ? nfTitle.textContent.trim() : ''));
      nfExtra.classList.add('has-video');
    } else if (nfGadget) {
      nfGadget.style.display = 'none';
    }
    if (window.fetch && /^https?:$/.test(location.protocol)) {
      feedEntries('/feeds/posts/default?alt=json&max-results=3').then(function (entries) {
        var latest = [];
        for (var le = 0; le < entries.length; le++) latest.push(feedPost(entries[le]));
        if (!latest.length) return;
        var block = doc.createElement('div');
        block.className = 'notfound-latest';
        var lh = doc.createElement('h2');
        lh.className = 'related-title';
        lh.textContent = 'Latest episodes';
        block.appendChild(lh);
        block.appendChild(cardGrid(latest, 'post-grid'));
        nfExtra.appendChild(block);
        nfExtra.classList.add('has-latest');
      });
    }
  }

  // ---------- Announcement bar (Link List: name = message, address = link or "-") ----------
  var announce = doc.getElementById('announce');
  var annLinks = announce ? announce.querySelectorAll('.widget-content li a') : [];
  var annIcons = {
    episode: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/>',
    event: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
    video: '<circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/>',
    email: '<rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="22 6 12 13 2 6"/>',
    support: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
    shop: '<path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" x2="21" y1="6" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    news: '<path d="M3 11l18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>'
  };
  function annIcon(text, href) {
    var t = (text + ' ' + href).toLowerCase();
    if (/download|checklist|pdf|free guide|workbook/.test(t)) return 'download';
    if (/live|event|tour|meet|webinar|\b\d{1,2}\s?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|calendar|ticket/.test(t)) return 'event';
    if (/episode|podcast|listen|folge|season/.test(t)) return 'episode';
    if (/youtube|youtu\.be|video|watch|trailer|premiere/.test(t)) return 'video';
    if (/newsletter|subscribe|email|mailto:/.test(t)) return 'email';
    if (/support|donat|paypal|ko-fi|patreon|spende/.test(t)) return 'support';
    if (/shop|store|merch|sale|order/.test(t)) return 'shop';
    return 'news';
  }
  if (announce && annLinks.length) {
    var annInner = doc.createElement('div');
    annInner.className = 'announce-inner container';
    var annItems = [];
    for (var an = 0; an < annLinks.length; an++) {
      var aText = annLinks[an].textContent.trim();
      var aHref = annLinks[an].getAttribute('href') || '';
      var isLink = aHref && !/^(-|#|\.)?$/.test(aHref.trim());
      var item = doc.createElement(isLink ? 'a' : 'p');
      item.className = 'announce-item' + (an === 0 ? ' is-active' : '');
      if (isLink) {
        item.href = aHref;
        if (/^https?:/i.test(aHref) && aHref.indexOf(location.host) < 0) {
          item.target = '_blank';
          item.rel = 'noopener';
        }
      }
      var liveMatch = /^\s*live\b[\s:|\-\u2013\u2014]*/i.exec(aText);
      if (liveMatch) {
        aText = aText.slice(liveMatch[0].length) || 'Live now';
        item.insertAdjacentHTML('beforeend', '<span class="live-badge">Live</span>');
      }
      var startsWithEmoji = !!liveMatch;
      if (!liveMatch) { try { startsWithEmoji = new RegExp('^\\p{Extended_Pictographic}', 'u').test(aText); } catch (err) {} }
      if (!startsWithEmoji) {
        item.insertAdjacentHTML('beforeend', '<svg aria-hidden="true" class="announce-icon" fill="none" height="15" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" viewBox="0 0 24 24" width="15">' + annIcons[annIcon(aText, aHref)] + '</svg>');
      }
      var aSpan = doc.createElement('span');
      aSpan.className = 'announce-text';
      aSpan.textContent = aText;
      item.appendChild(aSpan);
      if (isLink) item.insertAdjacentHTML('beforeend', '<svg aria-hidden="true" class="announce-arrow" fill="none" height="14" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4" viewBox="0 0 24 24" width="14"><line x1="5" x2="19" y1="12" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>');
      if (an > 0) item.setAttribute('aria-hidden', 'true');
      annInner.appendChild(item);
      annItems.push(item);
    }
    var annCurrent = 0;
    var annDots = [];
    var showAnn = function (n) {
      if (n === annCurrent) return;
      var old = annItems[annCurrent];
      old.classList.remove('is-active');
      old.classList.add('is-leaving');
      old.setAttribute('aria-hidden', 'true');
      setTimeout(function () { old.classList.remove('is-leaving'); }, 600);
      annCurrent = n;
      annItems[n].classList.add('is-active');
      annItems[n].removeAttribute('aria-hidden');
      for (var dn = 0; dn < annDots.length; dn++) annDots[dn].classList.toggle('is-active', dn === n);
    };
    if (annItems.length > 1) {
      var dotsBox = doc.createElement('div');
      dotsBox.className = 'announce-dots';
      for (var di = 0; di < annItems.length; di++) {
        var annDot = doc.createElement('button');
        annDot.type = 'button';
        annDot.className = di === 0 ? 'is-active' : '';
        annDot.setAttribute('aria-label', 'Show announcement ' + (di + 1));
        annDot.addEventListener('click', (function (k) { return function () { showAnn(k); }; })(di));
        dotsBox.appendChild(annDot);
        annDots.push(annDot);
      }
      annInner.appendChild(dotsBox);
      annInner.classList.add('has-dots');
      // Rotate every 5 seconds; pause while hovered, focused or touched; no rotation for reduced motion
      var annPaused = false;
      var pause = function () { annPaused = true; };
      var resume = function () { annPaused = false; };
      announce.addEventListener('mouseenter', pause);
      announce.addEventListener('mouseleave', resume);
      announce.addEventListener('focusin', pause);
      announce.addEventListener('focusout', resume);
      announce.addEventListener('touchstart', function () { pause(); setTimeout(resume, 8000); }, { passive: true });
      if (!reduceMotion) {
        setInterval(function () {
          if (!annPaused && !doc.hidden) showAnn((annCurrent + 1) % annItems.length);
        }, 5000);
      }
    }
    var annSection = announce.querySelector('.announce-section');
    if (annSection) annSection.style.display = 'none';
    announce.setAttribute('role', 'region');
    announce.setAttribute('aria-label', 'Announcements');
    announce.appendChild(annInner);
    announce.classList.add('has-items');
  }

  // Images in a post without a description (alt text) get the post title, for image search
  var altPost = doc.querySelector('.post-single');
  if (altPost) {
    var altTitle = ((altPost.querySelector('.post-title') || {}).textContent || '').trim();
    var bodyImgs = altPost.querySelectorAll('.post-body img');
    for (var bi = 0; bi < bodyImgs.length; bi++) {
      if (altTitle && !bodyImgs[bi].closest('.yt-lite') && !(bodyImgs[bi].getAttribute('alt') || '').trim()) bodyImgs[bi].setAttribute('alt', altTitle);
    }
  }

  // ---------- Structured data for search engines (JSON-LD) ----------
  function addJsonLd(data) {
    var ld = doc.createElement('script');
    ld.type = 'application/ld+json';
    ld.textContent = JSON.stringify(data);
    doc.head.appendChild(ld);
  }
  var metaContent = function (sel) { var m = doc.querySelector(sel); return m ? m.getAttribute('content') || '' : ''; };
  var siteName = metaContent('meta[property="og:site_name"]') || ((doc.querySelector('.brand-name') || {}).textContent || '').trim();
  var homeUrl = location.protocol + '//' + location.host + '/';
  var sameAs = [];
  var profileLinks = doc.querySelectorAll('#footer-connect .widget-content a[href^="http"], #LinkList6 .widget-content a[href^="http"]');
  for (var pl = 0; pl < profileLinks.length; pl++) {
    var profile = profileLinks[pl].href;
    if (!/wa\.me|whatsapp\.com\/send|api\.whatsapp/.test(profile) && sameAs.indexOf(profile) < 0) sameAs.push(profile);
  }
  var logoImg = doc.querySelector('.brand-mark img, .brand-logo img');
  var organization = { '@type': 'Organization', name: siteName, url: homeUrl };
  if (logoImg) organization.logo = logoImg.src;
  if (/^https?:$/.test(location.protocol)) {
    if (doc.body.classList.contains('pt-index') && location.pathname === '/') {
      var orgData = { '@context': 'https://schema.org' };
      for (var ok in organization) orgData[ok] = organization[ok];
      if (sameAs.length) orgData.sameAs = sameAs;
      addJsonLd({ '@context': 'https://schema.org', '@type': 'WebSite', name: siteName, url: homeUrl });
      addJsonLd(orgData);
    }
    var ldPost = doc.querySelector('.pt-item .post-single');
    if (ldPost) {
      var ldTitle = ((ldPost.querySelector('.post-title') || {}).textContent || doc.title).trim();
      var ldUrl = ldPost.getAttribute('data-url') || location.href.split(/[?#]/)[0];
      var ldTime = ldPost.querySelector('time[datetime]');
      var ldDate = ldTime ? ldTime.getAttribute('datetime') : '';
      var ldAuthor = ((ldPost.querySelector('.post-author') || {}).textContent || '').trim();
      var ldBody = ldPost.querySelector('.post-body');
      var ldDesc = metaContent('meta[name="description"]') || metaContent('meta[property="og:description"]') ||
        (ldBody ? ldBody.innerText.replace(/\s+/g, ' ').trim().slice(0, 200) : '');
      var ldImages = [];
      var ogImage = metaContent('meta[property="og:image"]');
      if (ogImage) ldImages.push(ogImage);
      var ldVideos = ldBody ? ldBody.querySelectorAll('.yt-lite[data-yt]') : [];
      if (!ldImages.length && ldVideos.length) ldImages.push('https://i.ytimg.com/vi/' + ldVideos[0].getAttribute('data-yt') + '/hqdefault.jpg');
      var ldLabels = [];
      var ldLabelLinks = ldPost.querySelectorAll('.post-labels a');
      for (var ll = 0; ll < ldLabelLinks.length; ll++) ldLabels.push(ldLabelLinks[ll].textContent.trim());
      var article = {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: ldTitle.slice(0, 110),
        url: ldUrl,
        mainEntityOfPage: ldUrl,
        datePublished: ldDate,
        dateModified: ldDate,
        publisher: organization
      };
      if (ldAuthor) article.author = { '@type': 'Person', name: ldAuthor };
      if (ldDesc) article.description = ldDesc;
      if (ldImages.length) article.image = ldImages;
      if (ldLabels.length) article.keywords = ldLabels.join(', ');
      addJsonLd(article);
      // Each YouTube video in the post, so it can appear in Google's video results
      for (var lv = 0; lv < ldVideos.length; lv++) {
        var vid = ldVideos[lv].getAttribute('data-yt');
        var videoLd = {
          '@context': 'https://schema.org',
          '@type': 'VideoObject',
          name: ldVideos.length > 1 ? ldTitle + ' (video ' + (lv + 1) + ')' : ldTitle,
          description: ldDesc || ldTitle,
          thumbnailUrl: ['https://i.ytimg.com/vi/' + vid + '/maxresdefault.jpg', 'https://i.ytimg.com/vi/' + vid + '/hqdefault.jpg'],
          embedUrl: 'https://www.youtube.com/embed/' + vid
        };
        if (ldDate) videoLd.uploadDate = ldDate;
        addJsonLd(videoLd);
      }
      var crumbs = [{ '@type': 'ListItem', position: 1, name: siteName || 'Home', item: homeUrl }];
      if (ldLabels.length) crumbs.push({ '@type': 'ListItem', position: 2, name: ldLabels[0], item: homeUrl + 'search/label/' + encodeURIComponent(ldLabels[0]) });
      crumbs.push({ '@type': 'ListItem', position: crumbs.length + 1, name: ldTitle, item: ldUrl });
      addJsonLd({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs });
    }
  }

  // Post share bar: the phone's own share menu (where supported) and printing
  var nativeShare = doc.querySelector('.js-native-share');
  var sharedPost = doc.querySelector('.post-single[data-url]');
  if (nativeShare && sharedPost && navigator.share) {
    nativeShare.hidden = false;
    nativeShare.addEventListener('click', function () {
      var heading = sharedPost.querySelector('.post-title');
      navigator.share({ title: heading ? heading.textContent.trim() : doc.title, url: sharedPost.getAttribute('data-url') }).catch(function () {});
    });
  }
  var printBtns = doc.querySelectorAll('.js-print');
  for (var pr = 0; pr < printBtns.length; pr++) {
    printBtns[pr].addEventListener('click', function () { window.print(); });
  }

  // Footer year
  var years = doc.querySelectorAll('.js-year');
  for (var y = 0; y < years.length; y++) years[y].textContent = String(new Date().getFullYear());
})();
