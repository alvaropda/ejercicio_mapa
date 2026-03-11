const LOGIN_STORAGE_KEY = 'malaga-user';
const FAVORITES_STORAGE_KEY = 'malaga-favorites';
const VALID_USER = { username: 'admin', password: '1234' };

const state = {
  map: null,
  markers: new Map(),
  features: [],
  favorites: new Set(JSON.parse(localStorage.getItem(FAVORITES_STORAGE_KEY) || '[]')),
  currentUser: localStorage.getItem(LOGIN_STORAGE_KEY) || ''
};

const dom = {
  logoutButton: document.getElementById('logoutButton'),
  loginButton: document.getElementById('loginButton'),
  placesList: document.getElementById('placesList'),
  loginForm: document.getElementById('loginForm'),
  usernameInput: document.getElementById('username'),
  passwordInput: document.getElementById('password'),
  loginError: document.getElementById('loginError')
};

function saveFavorites() {
  localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify([...state.favorites]));
}

function updateAuthUi() {
  const isLogged = Boolean(state.currentUser);
  dom.loginButton.classList.toggle('d-none', isLogged);
  dom.logoutButton.classList.toggle('d-none', !isLogged);
}

function buildListItem(feature) {
  const item = document.createElement('button');
  item.type = 'button';
  item.className = 'list-group-item list-group-item-action place-item';
  item.dataset.id = feature.id;

  const content = document.createElement('div');
  content.className = 'place-text';

  const title = document.createElement('div');
  title.className = 'place-name';
  title.textContent = feature.properties.NOMBRE;

  const address = document.createElement('div');
  address.className = 'place-address';
  address.textContent = feature.properties.DIRECCION;

  content.append(title, address);
  item.appendChild(content);
  item.addEventListener('click', () => focusPlace(feature.id));

  return item;
}

function refreshFavoritesUi() {
  document.querySelectorAll('.place-item').forEach((item) => {
    const placeId = item.dataset.id;
    let favoriteButton = item.querySelector('.favorite-button');
    const isFavorite = state.favorites.has(placeId);

    if (!state.currentUser) {
      if (favoriteButton) {
        favoriteButton.remove();
      }
      return;
    }

    if (!favoriteButton) {
      favoriteButton = document.createElement('button');
      favoriteButton.type = 'button';
      favoriteButton.className = 'btn favorite-button';
      favoriteButton.setAttribute('aria-label', 'Alternar favorito');
      favoriteButton.innerHTML = '<span class="favorite-icon">&#9829;</span>';
      favoriteButton.addEventListener('click', (event) => {
        event.stopPropagation();
        toggleFavorite(placeId);
      });
      item.appendChild(favoriteButton);
    }

    favoriteButton.classList.toggle('is-favorite', isFavorite);
  });
}

function renderList() {
  dom.placesList.innerHTML = '';
  state.features.forEach((feature) => {
    dom.placesList.appendChild(buildListItem(feature));
  });
  refreshFavoritesUi();
}

function showPlaceDetail(feature) {
  Swal.fire({
    width: 420,
    confirmButtonText: 'OK',
    buttonsStyling: true,
    customClass: {
      popup: 'place-modal',
      confirmButton: 'btn btn-primary px-4'
    },
    html: `
      <div class="place-modal-icon">i</div>
      <h2 class="place-modal-title">${feature.properties.NOMBRE}</h2>
      <p class="place-modal-address">Direccion: ${feature.properties.DIRECCION}</p>
      <p class="place-modal-description">${feature.properties.DESCRIPCION || ''}</p>
    `
  });
}

function focusPlace(placeId) {
  const feature = state.features.find((entry) => entry.id === placeId);
  if (!feature) {
    return;
  }

  const [lng, lat] = feature.geometry.coordinates;
  state.map.setView([lat, lng], 17, { animate: true });
  const marker = state.markers.get(placeId);
  if (marker) {
    marker.openPopup();
  }
  showPlaceDetail(feature);
}

function toggleFavorite(placeId) {
  if (!state.currentUser) {
    Swal.fire({
      icon: 'warning',
      title: 'Inicia sesion',
      text: 'Debes iniciar sesion con admin / 1234 para usar favoritos.',
      confirmButtonText: 'OK'
    });
    return;
  }

  if (state.favorites.has(placeId)) {
    state.favorites.delete(placeId);
  } else {
    state.favorites.add(placeId);
  }

  saveFavorites();
  refreshFavoritesUi();
}

function addMarkers() {
  state.features.forEach((feature) => {
    const [lng, lat] = feature.geometry.coordinates;
    const marker = L.marker([lat, lng]).addTo(state.map);
    marker.bindPopup(feature.properties.NOMBRE);
    marker.on('click', () => focusPlace(feature.id));
    state.markers.set(feature.id, marker);
  });
}

async function loadPlaces() {
  const response = await fetch('/data/monumentos.geojson');
  const data = await response.json();
  state.features = data.features;
  renderList();
  addMarkers();
}

function initMap() {
  state.map = L.map('map', { zoomControl: true }).setView([36.71935, -4.42002], 15);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(state.map);
}

function bindEvents() {
  dom.loginForm.addEventListener('submit', (event) => {
    event.preventDefault();

    const username = dom.usernameInput.value.trim();
    const password = dom.passwordInput.value.trim();

    if (username !== VALID_USER.username || password !== VALID_USER.password) {
      dom.loginError.textContent = 'Usuario o contrasena incorrectos.';
      dom.loginError.classList.remove('d-none');
      return;
    }

    dom.loginError.classList.add('d-none');
    state.currentUser = username;
    localStorage.setItem(LOGIN_STORAGE_KEY, username);
    updateAuthUi();
    refreshFavoritesUi();

    const modal = bootstrap.Modal.getInstance(document.getElementById('loginModal'));
    modal.hide();
    dom.loginForm.reset();
  });

  dom.logoutButton.addEventListener('click', () => {
    state.currentUser = '';
    localStorage.removeItem(LOGIN_STORAGE_KEY);
    updateAuthUi();
    refreshFavoritesUi();
  });
}

async function init() {
  updateAuthUi();
  bindEvents();
  initMap();
  await loadPlaces();
}

init().catch(() => {
  Swal.fire({
    icon: 'error',
    title: 'Error',
    text: 'No se pudieron cargar los puntos de interes.'
  });
});
