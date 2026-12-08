export const PW_RULES = [
  { re: /.{8,}/, id: 'rule-length', text: 'At least 8 characters' },
  { re: /[A-Z]/, id: 'rule-upper', text: 'At least 1 uppercase letter' },
  { re: /[a-z]/, id: 'rule-lower', text: 'At least 1 lowercase letter' },
  { re: /[0-9]/, id: 'rule-number', text: 'At least 1 number' },
  { re: /[^A-Za-z0-9]/, id: 'rule-special', text: 'At least 1 special character (@#$%! etc.)' }
];

export function checkPasswordStrength(password = '') {
  const missing = PW_RULES.filter((r) => !r.re.test(password)).map((r) => r.text);
  return { valid: missing.length === 0, missing };
}

export function isValidEmail(val) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((val || '').trim());
}

export function isValidPhone(val) {
  const trimmed = (val || '').trim();
  if (!trimmed) return true;
  return /^\d{10}$/.test(trimmed);
}

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDate(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}

export const CAMPUS_LAT = 30.5094;
export const CAMPUS_LNG = 76.6566;
export const CAMPUS_RADIUS = 500;

export function getDistanceMetres(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function isOnCampus(lat, lng) {
  const dist = getDistanceMetres(lat, lng, CAMPUS_LAT, CAMPUS_LNG);
  return { onCampus: dist <= CAMPUS_RADIUS, distance: Math.round(dist) };
}

export function getTimeCategory(timeStr) {
  if (timeStr < '09:00') return { status: 'Present', label: 'On Time', isLate: false };
  if (timeStr <= '09:30') return { status: 'Late_1', label: 'Slightly Late', isLate: true };
  return { status: 'Late_2', label: 'Late', isLate: true };
}

export function getCurrentPosition({ fallbackToCampus = false, timeout = 12000 } = {}) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      if (fallbackToCampus) {
        resolve({ lat: CAMPUS_LAT, lng: CAMPUS_LNG, simulated: true });
      } else {
        reject('Your browser does not support geolocation.');
      }
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => {
        if (fallbackToCampus) {
          console.warn('Geolocation fallback used:', err.message);
          resolve({ lat: CAMPUS_LAT, lng: CAMPUS_LNG, simulated: true });
          return;
        }
        if (err.code === 1) reject('Location permission denied. Please allow location access and try again.');
        else if (err.code === 2) reject('Location unavailable. Make sure GPS/Wi-Fi is enabled.');
        else reject('Location request timed out. Try again.');
      },
      { enableHighAccuracy: true, timeout, maximumAge: 0 }
    );
  });
}

function formatInlineMarkdown(str) {
  if (!str) return '';
  return str
    .replace(/`([^`]+)`/g, '<code class="ai-inline-code">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_]+)__/g, '<strong>$1</strong>')
    .replace(/(?<![*\w])\*([^*]+)\*(?![*\w])/g, '<em>$1</em>')
    .replace(/(?<![_\w])_([^_]+)_(?![_\w])/g, '<em>$1</em>');
}

export function formatAiResponse(rawText) {
  if (!rawText) return '';

  let text = String(rawText)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();

  const rawBlocks = text.split(/\n{2,}/);
  const formattedBlocks = [];

  for (const block of rawBlocks) {
    const trimmedBlock = block.trim();
    if (!trimmedBlock) continue;
    const lines = trimmedBlock.split('\n');

    let inList = false;
    let listType = null;
    let pBuffer = [];
    let blockHtml = '';

    const flushPBuffer = () => {
      if (pBuffer.length > 0) {
        blockHtml += '<p>' + pBuffer.map(formatInlineMarkdown).join('<br>') + '</p>';
        pBuffer = [];
      }
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const isUl = /^[-*•]\s+/.test(line);
      const isOl = /^\d+\.\s+/.test(line);

      if (isUl) {
        flushPBuffer();
        if (!inList || listType !== 'ul') {
          if (inList) blockHtml += listType === 'ul' ? '</ul>' : '</ol>';
          blockHtml += '<ul>';
          inList = true;
          listType = 'ul';
        }
        blockHtml += '<li>' + formatInlineMarkdown(line.replace(/^[-*•]\s+/, '')) + '</li>';
      } else if (isOl) {
        flushPBuffer();
        if (!inList || listType !== 'ol') {
          if (inList) blockHtml += listType === 'ul' ? '</ul>' : '</ol>';
          blockHtml += '<ol>';
          inList = true;
          listType = 'ol';
        }
        blockHtml += '<li>' + formatInlineMarkdown(line.replace(/^\d+\.\s+/, '')) + '</li>';
      } else if (/^#{1,4}\s+/.test(line) && lines.length === 1) {
        flushPBuffer();
        if (inList) {
          blockHtml += listType === 'ul' ? '</ul>' : '</ol>';
          inList = false;
          listType = null;
        }
        const level = (line.match(/^#+/) || ['###'])[0].length;
        const tag = level <= 2 ? 'h3' : 'h4';
        blockHtml += `<${tag}>${formatInlineMarkdown(line.replace(/^#+\s*/, ''))}</${tag}>`;
      } else {
        if (inList) {
          blockHtml += listType === 'ul' ? '</ul>' : '</ol>';
          inList = false;
          listType = null;
        }
        pBuffer.push(line);
      }
    }

    flushPBuffer();
    if (inList) {
      blockHtml += listType === 'ul' ? '</ul>' : '</ol>';
    }

    if (blockHtml) formattedBlocks.push(blockHtml);
  }

  return formattedBlocks.join('');
}
