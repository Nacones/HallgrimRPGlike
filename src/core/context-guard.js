// Si la tarjeta gráfica pierde el dibujo (controlador reiniciado, memoria llena) la pantalla quedaría negra o a medias: se avisa y se vuelve con un botón.
import { renderer } from './engine.js';
import { menuState } from './state.js';

renderer.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  menuState.on = true;

  const box = document.createElement('div');
  box.className = 'ctx-perdido';
  box.innerHTML =
    '<div><h2>La imagen se apagó</h2><p>Tu tarjeta gráfica soltó el juego. La partida quedó guardada en la última sala.</p><button type="button">Volver a entrar</button></div>';
  box.querySelector('button').onclick = () => location.reload();
  document.body.append(box);
  box.querySelector('button').focus();
});
