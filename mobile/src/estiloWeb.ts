import { Platform } from 'react-native';

/**
 * Ajustes de CSS que só existem no navegador. O Edge põe um "olho" próprio nos campos de senha;
 * como o app já tem o botão "Mostrar", apareciam dois botões para a mesma coisa.
 * No celular este arquivo não faz nada.
 */
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const estilo = document.createElement('style');
  estilo.textContent = 'input::-ms-reveal, input::-ms-clear { display: none; }';
  document.head.appendChild(estilo);
}
