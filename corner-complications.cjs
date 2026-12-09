const pad = value => String(value).padStart(2,'0');
const valid = value => typeof value === 'number' && Number.isFinite(value);
const clock = value => value && Number.isInteger(value.hour) && value.hour >= 0 && value.hour < 24 && Number.isInteger(value.minute) && value.minute >= 0 && value.minute < 60;
function nextSunEvent(nowMinutes, forecast) {
  if (!valid(nowMinutes) || nowMinutes < 0 || nowMinutes >= 1440 || !Array.isArray(forecast)) return null;
  const events = [];
  forecast.forEach((day, offset) => ['sunrise','sunset'].forEach(kind => {
    const event = day && day[kind];
    if (clock(event)) {
      const at = offset * 1440 + event.hour * 60 + event.minute;
      if (at >= nowMinutes) events.push({kind, hour:event.hour, minute:event.minute, dayOffset:offset, at});
    }
  }));
  events.sort((a,b)=>a.at-b.at);
  return events[0] || null;
}
function windDirection(degrees) {
  return valid(degrees) ? ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'][Math.round(((degrees % 360 + 360) % 360) / 22.5) % 16] : '--';
}
const sample = {
  nowMinutes: 10 * 60 + 49,
  sunForecast: [{sunrise:{hour:8,minute:12},sunset:{hour:16,minute:2}},{sunrise:{hour:8,minute:14},sunset:{hour:16,minute:1}}],
  windSpeed:4.2, windDegrees:315, worldClocks:[{name:'WASHINGTON',hour:4,minute:49}], distanceMetres:4890
};
function cornerMarkup(accent, data = sample) {
  const sun = nextSunEvent(data.nowMinutes,data.sunForecast);
  const firstClock = Array.isArray(data.worldClocks) ? data.worldClocks[0] : null;
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const time = value => clock(value) ? `${pad(value.hour)}:${pad(value.minute)}` : '--:--';
  const sunset = sun && sun.kind === 'sunset';
  return `<g id="corner-complications" font-family="Bahnschrift, sans-serif" text-anchor="middle" fill="#${accent}">
    <g id="next-sun-event">
      <g transform="translate(83 117)" fill="none" stroke="#${accent}" stroke-width="2.5" stroke-linecap="round">
        <path d="M-11 2 A11 11 0 0 1 11 2 M-17 5 H17 M-18 10 H18 M-16 -5 L-20 -8 M16 -5 L20 -8 M0 -13 V-17 M-10 -11 L-13 -15 M10 -11 L13 -15"/>
        <path d="${sunset ? 'M0 -2 V10 M-4 6 L0 10 L4 6' : 'M0 10 V-2 M-4 2 L0 -2 L4 2'}" stroke="#bfced0"/>
      </g>
      <text x="83" y="159" font-size="25">${time(sun)}</text>
    </g>
    <g id="first-world-clock">
      <text x="397" y="125" font-size="14" fill="#bfced0" textLength="82" lengthAdjust="spacingAndGlyphs">${escape(firstClock && firstClock.name || 'WORLD TIME')}</text>
      <text x="397" y="159" font-size="26">${time(firstClock)}</text>
    </g>
    <g id="wind">
      <g transform="translate(82 324)" fill="none" stroke="#${accent}" stroke-width="2.8" stroke-linecap="round">
        <path d="M-17 -5 H5 C18 -5 18 -18 10 -18 C5 -18 4 -14 5 -12 M-21 3 H15 C25 3 25 -8 20 -8 M-13 11 H2 C13 11 12 23 6 21"/>
      </g>
      <text x="82" y="369" font-size="26">${valid(data.windSpeed) && data.windSpeed >= 0 ? data.windSpeed.toFixed(1) : '--'}</text>
      <text x="82" y="386" font-size="12" fill="#bfced0">m/s ${windDirection(data.windDegrees)}</text>
    </g>
    <g id="distance">
      <path transform="translate(397 331)" d="M-15 -13 L-8 -16 L-4 -7 L3 -2 L14 3 Q19 5 18 11 L-19 11 L-19 4 L-15 1 Z"/>
      <path transform="translate(397 331)" d="M-4 -6 L0 -9 M1 -2 L5 -5 M-18 7 H17" fill="none" stroke="#53331f" stroke-width="1.5"/>
      <text x="397" y="369" font-size="26">${valid(data.distanceMetres) && data.distanceMetres >= 0 ? (data.distanceMetres / 1000).toFixed(2) : '--'}</text>
      <text x="397" y="386" font-size="12" fill="#bfced0">KM</text>
    </g>
  </g>`;
}
module.exports = { sample, nextSunEvent, windDirection, cornerMarkup };
