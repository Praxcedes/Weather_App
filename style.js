// --- Global Constants and DOM Elements ---
const API_KEY = "YOUR_OWN_API_KEY"; // NOTE: API key is not strictly needed for Open-Meteo as it's free.
const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search?name=";
const FORECAST_BASE_URL = "https://api.open-meteo.com/v1/forecast?";

const weatherForm = document.getElementById("weatherForm");
const cityInput = document.getElementById("cityInput");
const weatherDisplay = document.getElementById("weatherDisplay");
const forecastDisplay = document.getElementById("forecastDisplay");
const errorMessage = document.getElementById("errorMessage");
const loadingMessage = document.getElementById("loadingMessage");
const unitToggleBtn = document.getElementById("unitToggleBtn");
const tempUnitDisplay = document.getElementById("tempUnitDisplay");

// --- State Management ---
let currentWeatherData = null;
let currentUnit = 'C'; // Initial unit

// --- Event Listeners ---
weatherForm.addEventListener("submit", function (e) {
  e.preventDefault();
  const city = cityInput.value.trim();
  if (city) {
    getWeather(city);
  } else {
    showError("Please enter a city name.");
  }
});

unitToggleBtn.addEventListener("click", toggleUnit);

// Event Delegation for Edit/Delete buttons on the main card
weatherDisplay.addEventListener("click", function (e) {
  if (e.target && e.target.id === "editBtn") {
    cityInput.value = currentWeatherData?.cityName || '';
    cityInput.focus();
  } else if (e.target && e.target.id === "deleteBtn") {
    weatherDisplay.innerHTML = "";
    forecastDisplay.classList.add("hidden");
    currentWeatherData = null;
    showError("Weather data cleared. Search for a new city!", 3000);
  }
});

// --- Core API Functions ---

async function getWeather(city) {
  showLoading(true);
  clearError();
  weatherDisplay.innerHTML = "";
  forecastDisplay.classList.add("hidden");

  try {
    // 1. Geocoding to get coordinates
    const geoResponse = await fetch(`${GEO_URL}${encodeURIComponent(city)}&count=1`);
    const geoData = await geoResponse.json();

    if (!geoData.results || geoData.results.length === 0) {
      throw new Error(`City "${city}" not found. Try a different spelling.`);
    }

    const { latitude, longitude, name, country } = geoData.results[0];

    // 2. Weather Forecast API Call (getting 5 days of min/max temps)
    const weatherUrl = `${FORECAST_BASE_URL}latitude=${latitude}&longitude=${longitude}&current_weather=true&hourly=relativehumidity_2m&daily=weathercode,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=6`;

    const weatherResponse = await fetch(weatherUrl);
    const weatherData = await weatherResponse.json();

    // 3. Process and Display Data
    const { current_weather, daily, hourly } = weatherData;
    
    // The current humidity is approximated by the first entry in the hourly array
    const currentHumidity = hourly.relativehumidity_2m[0];

    currentWeatherData = {
        cityName: name,
        countryCode: country,
        tempC: current_weather.temperature,
        humidity: currentHumidity,
        windSpeed: current_weather.windspeed,
        time: current_weather.time,
        weatherCode: current_weather.weathercode,
        dailyForecast: daily
    };

    displayWeather(currentWeatherData);
    displayForecast(currentWeatherData.dailyForecast);

  } catch (error) {
    showError(error.message);
  } finally {
    showLoading(false);
  }
}

// --- Display & UI Functions ---

function displayWeather(data) {
  const { cityName, countryCode, tempC, humidity, windSpeed, time, weatherCode } = data;
  const temp = convertTemp(tempC, currentUnit);
  const unitSymbol = tempUnitDisplay.textContent;
  
  const weatherInfo = getWeatherDescriptionAndIcon(weatherCode);

  weatherDisplay.innerHTML = `
    <div class="weather-card">
      <img src="${weatherInfo.icon}" alt="${weatherInfo.description}" />
      <h3>${cityName}, ${countryCode}</h3>
      <p><strong>Description:</strong> ${weatherInfo.description}</p>
      <p><strong>Temperature:</strong> <span class="temp-value">${temp}</span>${unitSymbol}</p>
      <p><strong>Humidity:</strong> ${humidity}%</p>
      <p><strong>Wind:</strong> ${windSpeed} m/s</p>
      <p><strong>Time:</strong> ${new Date(time).toLocaleTimeString()}</p>
      <div class="button-group">
        <button id="editBtn">Edit</button>
        <button id="deleteBtn">Delete</button>
      </div>
    </div>
  `;
}

function displayForecast(daily) {
  const forecastCardsContainer = forecastDisplay.querySelector(".forecast-cards");
  forecastCardsContainer.innerHTML = "";
  
  // Start from the next day (index 1), and show 5 days (up to index 5)
  for (let i = 1; i <= 5 && i < daily.time.length; i++) {
    const date = new Date(daily.time[i]);
    const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
    
    const tempMaxC = daily.temperature_2m_max[i];
    const tempMinC = daily.temperature_2m_min[i];

    const maxTemp = convertTemp(tempMaxC, currentUnit);
    const minTemp = convertTemp(tempMinC, currentUnit);
    const unitSymbol = tempUnitDisplay.textContent;

    const weatherInfo = getWeatherDescriptionAndIcon(daily.weathercode[i]);

    const item = document.createElement('div');
    item.className = 'forecast-item';
    item.innerHTML = `
      <p class="day">${dayName}</p>
      <img src="${weatherInfo.icon}" alt="${weatherInfo.description}" />
      <p>Max: ${maxTemp}${unitSymbol}</p>
      <p>Min: ${minTemp}${unitSymbol}</p>
    `;
    forecastCardsContainer.appendChild(item);
  }

  forecastDisplay.classList.remove("hidden");
}


function toggleUnit() {
  currentUnit = currentUnit === 'C' ? 'F' : 'C';

  // Update button/display text
  unitToggleBtn.textContent = currentUnit === 'C' ? '°F' : '°C';
  tempUnitDisplay.textContent = currentUnit === 'C' ? '°C' : '°F';
  tempUnitDisplay.dataset.unit = currentUnit;

  // Re-render data if it exists
  if (currentWeatherData) {
    displayWeather(currentWeatherData);
    displayForecast(currentWeatherData.dailyForecast);
  }
}

// --- Utility Functions ---

function convertTemp(tempC, targetUnit) {
    if (targetUnit === 'F') {
        // Convert Celsius to Fahrenheit: (C * 9/5) + 32
        return (tempC * 9 / 5 + 32).toFixed(1);
    }
    return tempC.toFixed(1);
}


function showError(message, duration = 5000) {
  errorMessage.textContent = message;
  errorMessage.classList.remove("hidden");
  
  // Clear error after duration
  setTimeout(() => {
    if(errorMessage.textContent === message) {
        errorMessage.classList.add("hidden");
        errorMessage.textContent = "";
    }
  }, duration);
}

function clearError() {
  errorMessage.classList.add("hidden");
  errorMessage.textContent = "";
}

function showLoading(isVisible) {
  loadingMessage.classList.toggle("hidden", !isVisible);
}

// Map WMO weather codes (WMO 4850) to descriptions and icons
function getWeatherDescriptionAndIcon(code) {
  const weatherMap = {
    0: { description: "Clear sky", icon: "https://cdn-icons-png.flaticon.com/512/869/869869.png" },
    1: { description: "Mainly clear", icon: "https://cdn-icons-png.flaticon.com/512/1163/1163661.png" },
    2: { description: "Partly cloudy", icon: "https://cdn-icons-png.flaticon.com/512/1163/1163624.png" },
    3: { description: "Overcast", icon: "https://cdn-icons-png.flaticon.com/512/414/414825.png" },
    45: { description: "Fog", icon: "https://cdn-icons-png.flaticon.com/512/4005/4005901.png" },
    48: { description: "Rime fog", icon: "https://cdn-icons-png.flaticon.com/512/4005/4005901.png" },
    51: { description: "Light Drizzle", icon: "https://cdn-icons-png.flaticon.com/512/4150/4150897.png" },
    53: { description: "Moderate Drizzle", icon: "https://cdn-icons-png.flaticon.com/512/4150/4150897.png" },
    55: { description: "Dense Drizzle", icon: "https://cdn-icons-png.flaticon.com/512/4150/4150897.png" },
    61: { description: "Slight Rain", icon: "https://cdn-icons-png.flaticon.com/512/414/414974.png" },
    63: { description: "Moderate Rain", icon: "https://cdn-icons-png.flaticon.com/512/414/414974.png" },
    65: { description: "Heavy Rain", icon: "https://cdn-icons-png.flaticon.com/512/414/414974.png" },
    71: { description: "Slight Snow", icon: "https://cdn-icons-png.flaticon.com/512/642/642102.png" },
    80: { description: "Slight Rain Showers", icon: "https://cdn-icons-png.flaticon.com/512/1163/1163624.png" },
    81: { description: "Moderate Rain Showers", icon: "https://cdn-icons-png.flaticon.com/512/1163/1163624.png" },
    82: { description: "Violent Rain Showers", icon: "https://cdn-icons-png.flaticon.com/512/1163/1163624.png" },
    95: { description: "Thunderstorm", icon: "https://cdn-icons-png.flaticon.com/512/1146/1146869.png" },
    // Add more codes as needed from WMO 4850
  };

  return weatherMap[code] || { description: "Unknown Weather", icon: "https://cdn-icons-png.flaticon.com/512/252/252035.png" };
}