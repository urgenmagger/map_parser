# Map — сервис сбора отзывов с Яндекс.Карт

Тестовое задание: интеграция с Яндекс.Картами. Laravel 11 + Vue 3 SPA + Puppeteer-парсер.

## Быстрый старт

```bash
# 1. Клонировать репозиторий
git clone <repo-url> && cd map

# 2. Настроить .env
cp .env.example .env

# 3. Запустить
docker compose up -d --build

# 4. Установить PHP-зависимости
docker compose exec app composer install

# 5. Миграции + сид пользователя
docker compose exec app php artisan migrate --seed

# 6. Установить Node-зависимости и Chrome (для парсера)
docker compose exec node npm install --prefix parser

# 7. Собрать фронтенд
docker compose exec node npm run build

# 8. Открыть http://localhost:8080
```

## Переменные окружения

| Переменная | Назначение |
|---|---|
| `PARSER_HOST` | Хост парсера (в Docker: `node`) |
| `PARSER_PORT` | Порт парсера (по умолчанию `3000`) |

Остальные — стандартные для Laravel (DB, Sanctum, сессии).

## Логин

```
Email: test@example.com
Пароль: password
```

## Архитектура парсера

```
Laravel (PHP) → HTTP POST → Node.js server (parser/server.js)
                            → spawn → yandex-reviews-probe.js
                            → Puppeteer (headless Chrome)
                            → Яндекс.Карты (/reviews/ page + API intercept)
                            → JSON
                            → сохранение в MySQL
```

### Как это работает

1. Пользователь вставляет ссылку на организацию в Яндекс.Картах.
2. Laravel вызывает Node.js HTTP-сервис (`PARSER_HOST:PARSER_PORT`).
3. Node.js спавнит парсер с Puppeteer.
4. Парсер открывает страницу отзывов организации, читает SSR-состояние (мета-данные: название, адрес, рейтинг, количество оценок/отзывов).
5. Затем скроллит контейнер с отзывами и перехватывает API-запросы `fetchReview` — так собираются все отзывы (до 600).
6. Результат возвращается в Laravel, сохраняется в таблицы `organizations` и `reviews`.

### Пагинация

Все отзывы сохраняются в БД. Фронтенд запрашивает `GET /api/organizations/{id}?page=N` — Laravel отдаёт пагинированные отзывы по 50 штук без повторного парсинга.

## API

| Метод | Путь | Auth | Описание |
|---|---|---|---|
| `POST` | `/api/login` | нет | Логин `{email, password}` |
| `GET` | `/api/me` | да | Текущий пользователь |
| `POST` | `/api/logout` | да | Выход |
| `POST` | `/api/organizations` | да | Добавить организацию `{url}`, запустить парсер |
| `GET` | `/api/organizations/{id}?page=N` | да | Данные организации + пагинированные отзывы |

## Структура БД

- **organizations** — url, name, rating, ratings_count, reviews_count, status, error_message
- **reviews** — organization_id, external_id, author, review_date, text, rating

## Ограничения и что доделать

- **Капча:** Яндекс может показать капчу при частых запросах. Парсер детектит и возвращает ошибку.
- **Изменение API Яндекса:** разметка/формат SSR-состояния могут измениться — парсер сломается. Нужен мониторинг.
- **Синхронный парсинг:** сейчас парсер вызывается синхронно в HTTP-запросе. Для продакшена лучше вынести в очередь (queue/job), чтобы избежать таймаутов.
- **Тесты:** покрыты минимально (только стандартные example-тесты). Нужно добавить тесты на контроллеры и парсер.
- **UI:** минимальный, без адаптивной вёрстки и состояний «пусто».
- **Парсер URL:** принимает только формат `/org/<slug>/<id>/`, UUID-формат (`/org/<uuid>/`) пока не поддерживается.
