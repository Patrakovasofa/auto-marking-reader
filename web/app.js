const $ = id => document.getElementById(id);
let selectedFile = null, busy = false, previewUrl = null;

function message(text, error = false) {
  $('message').textContent = text;
  $('message').hidden = !text;
  $('message').classList.toggle('error', error);
}

function choose(file) {
  if (busy || !file) return;
  if (!/\.(jpe?g|png)$/i.test(file.name)) { message('Выберите фотографию JPG или PNG.', true); return; }
  if (!file.size || file.size > 40 * 1024 * 1024) { message('Выберите непустой файл размером до 40 МБ.', true); return; }
  selectedFile = file;
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = URL.createObjectURL(file);
  $('photo').src = previewUrl;
  $('overlay').replaceChildren();
  $('file-name').textContent = file.name;
  $('recognize').disabled = false;
  $('result').hidden = false;
  for (const id of ['heat-value', 'sheet-value', 'year-value', 'time-value']) $(id).textContent = '—';
  $('full-text').textContent = '';
  $('download-csv').hidden = true;
  $('download-json').hidden = true;
  message('');
}

function showResult(data) {
  $('photo').src = data.image_url;
  $('heat-value').textContent = data.heat_id || 'не найден';
  $('sheet-value').textContent = data.sheet_id || 'не найден';
  $('year-value').textContent = data.heat_year || 'не найден';
  $('time-value').textContent = data.elapsed_seconds.toFixed(2) + ' с';
  $('full-text').textContent = data.text || 'Текст не найден';

  const overlay = $('overlay');
  overlay.setAttribute('viewBox', `0 0 ${data.image_width} ${data.image_height}`);
  overlay.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  overlay.replaceChildren();
  for (const region of data.regions || []) {
    const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
    poly.setAttribute('points', region.points.map(p => p.join(',')).join(' '));
    overlay.append(poly);
  }

  $('download-csv').href = data.csv_url;
  $('download-csv').hidden = false;
  $('download-json').href = data.json_url;
  $('download-json').hidden = false;
}

$('file').addEventListener('change', e => choose(e.target.files[0]));

$('recognize').addEventListener('click', async () => {
  if (busy || !selectedFile) return;
  busy = true;
  $('recognize').disabled = true;
  $('file').disabled = true;
  $('recognize').textContent = 'Распознаём…';
  message('Обработка. Первый запуск может занять несколько минут.');
  try {
    const response = await fetch('/api/recognize', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Metal-Upload': '1',
        'X-File-Name': encodeURIComponent(selectedFile.name)
      },
      body: selectedFile
    });
    const data = await response.json();
    if (!response.ok) throw Error(data.error || 'Ошибка распознавания.');
    showResult(data);
    message('Готово.');
  } catch (error) {
    message(error.message, true);
  } finally {
    busy = false;
    $('recognize').disabled = !selectedFile;
    $('file').disabled = false;
    $('recognize').textContent = 'Распознать';
  }
});
