const DATABASE_NAME = "studyspace-library";
const DATABASE_VERSION = 1;

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains("courses")) {
        database.createObjectStore("courses", { keyPath: "id" });
      }
      if (!database.objectStoreNames.contains("decks")) {
        const decks = database.createObjectStore("decks", { keyPath: "id" });
        decks.createIndex("courseId", "courseId", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open your local study library."));
  });
}

async function requestResult(storeName, operation) {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, "readonly");
    const request = operation(transaction.objectStore(storeName));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not read your local study library."));
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => reject(transaction.error ?? new Error("Could not read your local study library."));
  });
}

async function writeRecord(storeName, record) {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, "readwrite");
    transaction.objectStore(storeName).put(record);
    transaction.oncomplete = () => {
      database.close();
      resolve(record);
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error("Could not save to your local study library."));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error ?? new Error("Saving to your local study library was interrupted."));
    };
  });
}

async function deleteRecord(storeName, id) {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, "readwrite");
    transaction.objectStore(storeName).delete(id);
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error("Could not delete from your local study library."));
    };
  });
}

export const storage = {
  listCourses: () => requestResult("courses", (store) => store.getAll()),
  listDecks: () => requestResult("decks", (store) => store.getAll()),
  saveCourse: (course) => writeRecord("courses", course),
  saveDeck: (deck) => writeRecord("decks", deck),
  deleteDeck: (id) => deleteRecord("decks", id),
  deleteCourse: (id) => deleteRecord("courses", id),
};
