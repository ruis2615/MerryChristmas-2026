// 初めて訪れた人に見せるオープニング。?intro を付けて開くと何度でも確認できる
const GREETING_MS = 5000;
const MESSAGE_MS = 4000;
const SEEN_KEY = 'intro-seen';

const intro = document.getElementById('intro');

function firstVisit() {
  if (new URLSearchParams(location.search).has('intro')) return true;
  try {
    if (localStorage.getItem(SEEN_KEY)) return false;
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    // 保存できない環境では毎回表示する
  }
  return true;
}

function play() {
  // 一文字ずつ落ちてくるように分割する
  let order = 0;
  for (const word of intro.querySelectorAll('.word')) {
    const letters = [...word.textContent].map((char) => {
      const span = document.createElement('span');
      span.textContent = char;
      span.style.setProperty('--i', order++);
      return span;
    });
    word.replaceChildren(...letters);
  }

  for (let i = 0; i < 28; i++) {
    const star = document.createElement('i');
    star.textContent = '✦';
    star.style.left = `${Math.random() * 96}%`;
    star.style.top = `${Math.random() * 94}%`;
    star.style.fontSize = `${10 + Math.random() * 22}px`;
    star.style.animationDelay = `${Math.random() * 2}s`;
    intro.append(star);
  }

  intro.hidden = false;
  const timers = [
    setTimeout(() => intro.classList.add('second'), GREETING_MS),
    setTimeout(close, GREETING_MS + MESSAGE_MS),
  ];

  function close() {
    timers.forEach(clearTimeout);
    removeEventListener('keydown', onKey);
    intro.classList.add('closing');
    setTimeout(() => intro.remove(), 700);
  }
  function onKey(event) {
    if (['Escape', 'Enter', ' '].includes(event.key)) close();
  }
  intro.addEventListener('click', close);
  addEventListener('keydown', onKey);
}

if (firstVisit()) play();
