// MarketSync-CRM Google Apps Script File

const API_BASE_URL = 'http://YOUR_SERVER_IP:3000/api'; // Замените на публичный URL вашего Node-сервера (e.g. ngrok)

function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('MarketSync CRM')
      .addItem('Синхронизировать остатки', 'syncInventory')
      .addToUi();
}

function syncInventory() {
  try {
    const url = `${API_BASE_URL}/inventory/sync`;
    const options = {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({})
    };
    const response = UrlFetchApp.fetch(url, options);
    
    if (response.getResponseCode() === 200) {
      SpreadsheetApp.getUi().alert('Синхронизация остатков начата сервером!');
    } else {
      SpreadsheetApp.getUi().alert('Ошибка: ' + response.getContentText());
    }
  } catch (error) {
    SpreadsheetApp.getUi().alert('Ошибка связи с сервером: ' + error.message);
  }
}

// Триггер onEdit вызывается автоматически при изменении любой ячейки
function onEdit(e) {
  if (!e) return;
  
  const sheet = e.source.getActiveSheet();
  const range = e.range;
  const col = range.getColumn();
  const row = range.getRow();
  
  // Допустим, лист называется "Заказы"
  if (sheet.getName() !== 'Заказы') return;
  
  // Допустим, колонка ID заказа - 1 (A), статус - 5 (E)
  const STATUS_COLUMN = 5; 
  const ID_COLUMN = 1;
  const STATUS_SOBRAN = 'Собран';
  
  // Если изменили статус, начинаем отправку на сервер
  if (col === STATUS_COLUMN && row > 1) { // Пропускаем заголовок
    const newStatus = e.value;
    const orderId = sheet.getRange(row, ID_COLUMN).getValue();
    
    if (newStatus === STATUS_SOBRAN) {
      updateOrderStatusInDB(orderId, newStatus);
    }
  }
}

function updateOrderStatusInDB(orderId, status) {
  try {
    const url = `${API_BASE_URL}/orders/${orderId}/status`;
    const options = {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ status: status })
    };
    const response = UrlFetchApp.fetch(url, options);
    Logger.log(response.getContentText());
  } catch (error) {
    Logger.log('Error updating status: ' + error.message);
  }
}
