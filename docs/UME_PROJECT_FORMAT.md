# UME_PROJECT v1

Файл .ume содержит один JSON-объект UTF-8. Полный пример приведён в [side-view.ume](../examples/side-view.ume). Все перечисленные поля обязательны.

| Поле | Содержимое |
|---|---|
| format, formatVersion | Строка UME_PROJECT и число 1 |
| projectId | UUID проекта |
| project | name — непустая строка, viewMode — side или top |
| editor | Параметры ниже |
| typeReferences | Уникальные записи id, name, builtin (boolean) для используемых типов и активного инструмента |
| objects | Прямоугольники в порядке отображения |

В editor сохраняются backgroundColor и gridColor в формате #RRGGBB, логические gridVisible и snapToGrid, camera с координатами центра x,y и коэффициентом zoom от 0.01 до 64. Масштаб 1 соответствует 40 логическим пикселям на клетку. activeTool принимает select или create, activeTypeId ссылается на typeReferences. selectedObjectId равен UUID либо null. Если выбранного объекта больше нет, выделение сбрасывается.

Пример записи objects

```json
{
  "id": "7f819b67-e312-4c48-b75b-366a29f24389",
  "type": "wall",
  "position": {"x": -5, "y": 1.5},
  "size": {"width": 10, "height": 2},
  "colorOverride": null,
  "zIndex": 0
}
```

UUID уникален в проекте. type ссылается на id типа. position задаёт нижний левый угол, размеры положительные, числа конечные, zIndex целый. colorOverride допускает #RRGGBB или null. Геометрия соответствует [UME_MAP](JSON_FORMAT.md).

Пользовательские цвета и паттерны находятся в локальном реестре. Ссылка сохраняет исходные id и name при отсутствии определения. История и пути в файл не попадают. Переходы между версиями централизованы в migrate в src/model.ts. Неизвестные версии отклоняются до разбора. Изменения камеры, выбора и инструмента попадают в следующий файл при явном сохранении, сами по себе индикатор изменений не включают.
