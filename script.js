// JavaScript - シンプル版

// 緯度・経度 (福岡)
const latitude = 33.6;
const longitude = 130.4167;

// Open-MeteoのAPI URL（湿度を取得するために hourly=relativehumidity_2m を追加）
const apiUrl = (lat, lon) => `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&hourly=relativehumidity_2m&timezone=auto`;

// ボタンの取得
const btn = document.getElementById('get-weather-btn');
const iconElem = document.getElementById('weather-icon');
const textElem = document.getElementById('weather-text');
const tempElem = document.getElementById('temperature');
const humElem = document.getElementById('humidity');

// 全国結果要素
const hottestName = document.getElementById('hottest-name');
const hottestTemp = document.getElementById('hottest-temp');
const hottestHum = document.getElementById('hottest-hum');
const coldestName = document.getElementById('coldest-name');
const coldestTemp = document.getElementById('coldest-temp');
const coldestHum = document.getElementById('coldest-hum');
const hottestList = document.getElementById('hottest-list');
const coldestList = document.getElementById('coldest-list');

// 天気コードの変換（簡易）
const weatherCodes = {
  0: { text: '快晴', icon: '☀️' },
  1: { text: '晴れ', icon: '🌤️' },
  2: { text: '一部曇り', icon: '⛅' },
  3: { text: '曇り', icon: '☁️' },
  61: { text: '小雨', icon: '🌧️' },
  63: { text: '雨', icon: '🌧️' },
  65: { text: '大雨', icon: '🌧️' }
};

// 天気情報を取得する関数
async function fetchWeather() {
  try {
    if (humElem) humElem.textContent = '湿度: 読込中...';
    if (hottestList) hottestList.innerHTML = '';
    if (coldestList) coldestList.innerHTML = '';

    const res = await fetch(apiUrl(latitude, longitude));
    const data = await res.json();

    const current = data.current_weather;
    if (!current) return;

    const temp = current.temperature;
    const code = current.weathercode;

    // 湿度は hourly.relativehumidity_2m から current.time に対応するものを参照
    let humidity = null;
    if (data.hourly && data.hourly.time && data.hourly.relativehumidity_2m) {
      // まず完全一致で探す
      let idx = data.hourly.time.indexOf(current.time);
      // 一致しない場合は最も近い時刻を探す（タイムゾーン差や分単位差に対応）
      if (idx === -1) {
        try {
          const curTs = new Date(current.time).getTime();
          let best = -1;
          let bestDiff = Infinity;
          data.hourly.time.forEach((t, i) => {
            const ts = new Date(t).getTime();
            const diff = Math.abs(ts - curTs);
            if (diff < bestDiff) { bestDiff = diff; best = i; }
          });
          if (best !== -1) idx = best;
        } catch (e) {
          // パース失敗したら無視
        }
      }
      if (idx !== -1) humidity = data.hourly.relativehumidity_2m[idx];
    }

    const info = weatherCodes[code] || { text: '不明', icon: '?' };
    iconElem.textContent = info.icon;
    textElem.textContent = info.text;
    tempElem.textContent = `${temp}℃`;
    humElem.textContent = humidity !== null ? `湿度: ${humidity}%` : '湿度: 取得不可';

    // 全国のランキング更新
    updateNationwideTopics();
  } catch (e) {
    console.error('fetchWeather エラー', e);
    if (textElem) textElem.textContent = 'データ取得に失敗しました';
  }
}

// 日本の代表都市リスト（必要ならここを編集）
const cities = [
  { name: '札幌', lat: 43.06417, lon: 141.34694 },
  { name: '仙台', lat: 38.26889, lon: 140.87194 },
  { name: '東京', lat: 35.68944, lon: 139.69167 },
  { name: '名古屋', lat: 35.18028, lon: 136.90667 },
  { name: '大阪', lat: 34.68639, lon: 135.52 },
  { name: '広島', lat: 34.39639, lon: 132.45944 },
  { name: '福岡', lat: 33.6, lon: 130.4167 },
  { name: '鹿児島', lat: 31.59656, lon: 130.55711 },
  { name: '那覇', lat: 26.2125, lon: 127.68111 },
  { name: '新潟', lat: 37.90222, lon: 139.02361 }
];

// 全国の最熱/最寒を算出して表示する（上位5）
async function updateNationwideTopics() {
  try {
    const promises = cities.map(c => fetch(apiUrl(c.lat, c.lon)).then(r => r.json()).then(d => ({ city: c.name, data: d })));
    const results = await Promise.all(promises);

    const entries = results.map(r => {
      const cur = r.data.current_weather || {};
      let hum = null;
      if (r.data.hourly && r.data.hourly.time && r.data.hourly.relativehumidity_2m) {
        // nearest-time fallback like above
        let idx = r.data.hourly.time.indexOf(cur.time);
        if (idx === -1) {
          try {
            const curTs = new Date(cur.time).getTime();
            let best = -1; let bestDiff = Infinity;
            r.data.hourly.time.forEach((t, i) => {
              const ts = new Date(t).getTime();
              const diff = Math.abs(ts - curTs);
              if (diff < bestDiff) { bestDiff = diff; best = i; }
            });
            if (best !== -1) idx = best;
          } catch (e) {}
        }
        if (idx !== -1) hum = r.data.hourly.relativehumidity_2m[idx];
      }
      const weather = weatherCodes[cur.weathercode] || { text: '不明', icon: '?' };
      return { name: r.city, temp: cur.temperature ?? null, humidity: hum, weatherText: weather.text, weatherIcon: weather.icon };
    }).filter(e => e.temp !== null);

    if (entries.length === 0) return;

    const sortedDesc = entries.slice().sort((a, b) => b.temp - a.temp);
    const top5Hot = sortedDesc.slice(0, 5);
    const sortedAsc = entries.slice().sort((a, b) => a.temp - b.temp);
    const top5Cold = sortedAsc.slice(0, 5);

    const hottest = top5Hot[0];
    const coldest = top5Cold[0];

    if (hottest) {
      hottestName.textContent = `${hottest.weatherIcon || ''} ${hottest.name}`;
      hottestTemp.textContent = `${hottest.temp}℃`;
      hottestHum.textContent = `湿度: ${hottest.humidity !== null ? hottest.humidity + '%' : '--'}`;
    }
    if (coldest) {
      coldestName.textContent = `${coldest.weatherIcon || ''} ${coldest.name}`;
      coldestTemp.textContent = `${coldest.temp}℃`;
      coldestHum.textContent = `湿度: ${coldest.humidity !== null ? coldest.humidity + '%' : '--'}`;
    }

    if (hottestList) {
      hottestList.innerHTML = top5Hot.map((e, i) => {
        const rank = i + 1;
        const humText = e.humidity !== null ? e.humidity + '%' : '--';
        return `<li class="rank-item ${rank === 1 ? 'top1' : ''}"><span class="rank-badge">${rank}</span><span class="city-name">${e.weatherIcon || ''} ${e.name}</span><span class="rank-temp">${e.temp}℃</span><span class="rank-hum">湿度: ${humText}</span></li>`;
      }).join('');
    }

    if (coldestList) {
      coldestList.innerHTML = top5Cold.map((e, i) => {
        const rank = i + 1;
        const humText = e.humidity !== null ? e.humidity + '%' : '--';
        return `<li class="rank-item ${rank === 1 ? 'top1' : ''}"><span class="rank-badge">${rank}</span><span class="city-name">${e.weatherIcon || ''} ${e.name}</span><span class="rank-temp">${e.temp}℃</span><span class="rank-hum">湿度: ${humText}</span></li>`;
      }).join('');
    }

  } catch (e) {
    console.error('全国データ取得エラー', e);
  }
}

// ボタンをクリックしたら実行
btn.addEventListener('click', fetchWeather);

// 初期動作はなし（必要なら自動取得を有効に）