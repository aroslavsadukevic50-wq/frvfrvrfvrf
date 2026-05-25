const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const app = express();
const ERROR_LOG_FILE = path.join(__dirname, 'errors.log');

app.use(express.json());

// 1
app.get('/error', (req, res) => {
    try {
        throw new Error('Тестовое исключение');
    } catch (err) {
        console.error('Задание 1:', err.message);
        res.status(500).send('Internal Server Error');
    }
});

// 2
app.post('/parse-json', (req, res) => {
    try {
        // Получаем тело запроса как строку, затем парсим
        const jsonString = JSON.stringify(req.body);
        JSON.parse(jsonString);
        res.json({ success: true, data: req.body });
    } catch (err) {
        console.error('Задание 2:', err.message);
        res.status(400).send('Bad Request: Некорректный JSON');
    }
});

// 3
app.get('/user', (req, res) => {
    try {
        const { name } = req.query;
        if (!name || name.trim() === '') {
            throw new Error('Имя обязательно');
        }
        res.json({ message: `Привет, ${name}!` });
    } catch (err) {
        console.error('Задание 3:', err.message);
        res.status(400).send(err.message);
    }
});

// 4
app.get('/fetch', async (req, res) => {
    try {
        const response = await fetch('https://jsonplaceholder.typicode.com/posts/1');

        if (!response.ok) {
            throw new Error(`HTTP ошибка: ${response.status}`);
        }

        const data = await response.json();
        res.json(data);
    } catch (err) {
        console.error('Задание 4:', err.message);
        res.status(503).send('Service Unavailable: Не удалось получить данные');
    }
});

// 6
// Функция для логирования ошибок в файл
async function logErrorToFile(err) {
    const timestamp = new Date().toISOString();
    const logEntry = `[${timestamp}] Сообщение ошибки: ${err.message}\n`;

    try {
        await fs.appendFile(ERROR_LOG_FILE, logEntry);
        console.log('Ошибка записана в лог-файл');
    } catch (logErr) {
        console.error('Не удалось записать ошибку в файл:', logErr.message);
    }
}

// Маршрут с логированием ошибки в файл
app.get('/error-with-log', async (req, res) => {
    try {
        throw new Error('Ошибка для логирования в файл');
    } catch (err) {
        console.error('Задание 6:', err.message);
        await logErrorToFile(err);
        res.status(500).send('Internal Server Error (залогировано)');
    }
});

// 7
app.get('/divide', (req, res) => {
    try {
        const { a, b } = req.query;

        // Проверка наличия параметров
        if (a === undefined || b === undefined) {
            throw new Error('Отсутствуют параметры');
        }

        const numA = parseFloat(a);
        const numB = parseFloat(b);

        // Проверка на корректность чисел
        if (isNaN(numA) || isNaN(numB)) {
            throw new Error('Некорректные числа');
        }

        if (numB === 0) {
            throw new Error('Деление на ноль');
        }

        const result = numA / numB;
        res.json({ result });
    } catch (err) {
        console.error('Задание 7:', err.message);

        // Различаем типы ошибок по сообщению
        if (err.message === 'Деление на ноль') {
            return res.status(400).send('Bad Request: Деление на ноль запрещено');
        } else if (err.message === 'Отсутствуют параметры') {
            return res.status(400).send('Bad Request: Необходимо передать параметры a и b');
        } else if (err.message === 'Некорректные числа') {
            return res.status(400).send('Bad Request: Параметры должны быть числами');
        } else {
            return res.status(500).send('Internal Server Error');
        }
    }
});

// 8
app.get('/data', (req, res, next) => {
    try {
        // Симулируем ошибку
        throw new Error('Ошибка в маршруте /data');
    } catch (err) {
        console.error('Задание 8: Проброс ошибки в централизованный обработчик');
        next(err); // Передаем ошибку в централизованный обработчик
    }
});

// 9
app.get('/read-file', async (req, res) => {
    try {
        // Пытаемся прочитать файл синхронно
        const data = await fs.readFile(path.join(__dirname, 'data.txt'), 'utf8');
        res.json({ content: data });
    } catch (err) {
        console.error('Задание 9:', err.message);

        // Проверяем конкретную ошибку ENOENT (файл не найден)
        if (err.code === 'ENOENT') {
            res.status(404).send('Not Found: Файл не найден');
        } else {
            res.status(500).send('Internal Server Error');
        }
    }
});

// 10
app.post('/process', async (req, res) => {
    try {
        // 1. Парсим JSON из тела запроса (express.json() уже сделал это)
        // Проверяем, что тело запроса не пустое
        if (!req.body || Object.keys(req.body).length === 0) {
            throw new Error('Тело запроса не может быть пустым');
        }

        // 2. Проверяем наличие поля email
        if (!req.body.email) {
            throw new Error('Поле email обязательно');
        }

        // Простая валидация email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(req.body.email)) {
            throw new Error('Некорректный формат email');
        }

        // 3. Сохраняем данные в файл
        const filename = `user_${Date.now()}.json`;
        const filePath = path.join(__dirname, filename);
        await fs.writeFile(filePath, JSON.stringify(req.body, null, 2));

        res.json({
            success: true,
            message: 'Данные успешно сохранены',
            filename
        });

    } catch (err) {
        // Логируем ошибку в консоль
        console.error('Задание 10:', err.message);

        // Логируем в файл
        await logErrorToFile(err);

        // Отправляем 422 Unprocessable Entity с описанием проблемы
        res.status(422).send(`Unprocessable Entity: ${err.message}`);
    }
});

// ========== Централизованный обработчик ошибок (Задание 5) ==========
app.use((err, req, res, next) => {
    console.error('Централизованный обработчик:', err.stack);

    // Дополнительно логируем в файл (Задание 6)
    logErrorToFile(err);

    res.status(500).send('Что-то пошло не так!');
});

app.listen(3000, () => {
    console.log('Сервер запущен на http://localhost:3000');
});