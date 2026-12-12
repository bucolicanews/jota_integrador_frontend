import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import { store } from './store';
import App from './App';
import './index.css';
// Global (não só em EditorTemplateTags) -- conteúdo com classes ql-align-*/ql-indent-*
// é exibido em páginas que podem não ter montado o editor ainda (ex: preview de
// ContratoPreencher.tsx), e sem esse CSS essas classes não têm efeito nenhum.
import 'react-quill/dist/quill.snow.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </React.StrictMode>,
);
