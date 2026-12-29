# UME_MAP v1

Файл UTF-8 описывает двумерную карту игры. Минимальный полный пример пустой карты

```json
{
  "format": "UME_MAP",
  "formatVersion": 1,
  "name": "Room",
  "viewMode": "side",
  "coordinateSystem": {
    "dimensions": 2,
    "xDirection": "right",
    "yDirection": "up",
    "objectOrigin": "bottom-left",
    "unitsPerGridCell": 1
  },
  "bounds": null,
  "types": [],
  "objects": []
}
```

Все показанные поля обязательны. Проверяйте format и formatVersion до чтения объектов. name — название карты, viewMode принимает side (сбоку) или top (сверху). Система координат фиксирована. X растёт вправо, Y вверх, клетка равна одной мировой единице. Координаты могут быть отрицательными. Координаты и размеры могут быть дробными.

types содержит только используемые типы. Запись имеет вид `{"id":"wall","name":"Wall","builtin":true}`. Используйте стабильный id для определения семантики. name служит подписью.

| id | Возможное назначение |
|---|---|
| wall | Стена |
| floor | Пол или платформа |
| ceiling | Потолок |
| door | Дверь |
| passage | Переход |
| chest | Сундук |
| enemy | Область появления врага |
| trap | Ловушка |
| destructible | Разрушаемая область |
| decoration | Декор |

Пользовательские типы имеют builtin=false. Сопоставляйте их по полному id, включая префикс custom:. Неизвестный тип допустим. Сохраните его при преобразовании карты, при визуализации можно пропустить или обозначить нейтрально. Игровая логика реализуется отдельно.

Каждый элемент objects содержит все поля следующей записи

```json
{"id":"7f819b67-e312-4c48-b75b-366a29f24389","type":"wall","x":-5,"y":1.5,"width":10,"height":2,"colorOverride":null,"zIndex":0}
```

id — уникальный UUID, type — ссылка на types[].id. Позиция (x,y) соответствует **нижнему левому углу**. width и height положительны. Прямоугольник 10×2 — один объект. Пересечения допустимы. Больший целочисленный zIndex рисуется поверх меньшего, при равенстве сохраняйте порядок массива. colorOverride содержит необязательную визуальную информацию в виде #RRGGBB или null. Данные редактора отсутствуют.

bounds равен null для пустой карты. Иначе minX и minY — минимумы x и y, maxX и maxY — максимумы x + width и y + height по всем объектам. Границы не сдвигают начало координат.

## Three.js

Геометрия обычно центрируется относительно позиции Mesh. В примере вызывающий код предоставляет scene и функцию создания прямоугольника нужного размера в локальной плоскости XY.

```js
async function loadMap(url, scene, makeRectangle) {
  const response = await fetch(url);
  if (!response.ok) throw Error(String(response.status));
  const map = await response.json();
  if (map.format !== "UME_MAP" || map.formatVersion !== 1) throw Error("UME_MAP v1");
  for (const object of map.objects) {
    const mesh = makeRectangle(object.width, object.height, object.type);
    if (!mesh) continue;
    mesh.renderOrder = object.zIndex;
    mesh.position.x = object.x + object.width / 2;
    mesh.position.y = object.y + object.height / 2;
    scene.add(mesh);
  }
}
```

Для вида сверху на XZ замените установку позиции следующим фрагментом

```js
mesh.rotation.x = -Math.PI / 2;
mesh.position.x = object.x + object.width / 2;
mesh.position.z = -(object.y + object.height / 2);
```

Направление Z выбирает игра. Для перекрывающихся поверхностей настройте глубину отдельно с учётом выбранного способа отображения.
