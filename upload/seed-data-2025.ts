/**
 * Штатное расписание АО «Интеркросс» на 31.12.2025 (128 сотрудников, 23 подразделения).
 * Сгенерировано из файла «Штатная расстановка на 31.12.2025.xlsx».
 */
import type { OrgNode } from "./types";
import { makeId, guessSalaryByPosition, cleanName, guessStatus } from "./seed-data";
import { getDeptCharter, getPositionInstruction } from "./charters";

interface Dept2025 {
  name: string;
  employees: { name: string; position: string; salary: number; rate: number; status: string }[];
}

const SEED_2025: Dept2025[] = [
  { name: "Бухгалтерия", employees: [
    { name: "Мельникова Ирина Юрьевна", position: "Бухгалтер", salary: 75863, rate: 1.0, status: "active" },
    { name: "Быкова Оксана Александровна", position: "Ведущий бухгалтер", salary: 86400, rate: 0.5, status: "internal_plurality" },
    { name: "Кожевников Сергей Валентинович", position: "Главный бухгалтер", salary: 114943, rate: 1.0, status: "active" },
  ]},
  { name: "Производственно-диспетчерский отдел (ПДО)", employees: [
    { name: "Рычкова Татьяна Сергеевна", position: "Инженер по организации производства", salary: 25875, rate: 1.0, status: "active" },
    { name: "Клименко Ирина Николаевна", position: "Начальник производственно-диспетчерского отдела", salary: 68966, rate: 1.0, status: "active" },
    { name: "Денисова Тамара Михайловна", position: "Старший инженер-диспетчер", salary: 30471, rate: 1.0, status: "active" },
    { name: "Худяков Александр Александрович", position: "Такелажник", salary: 25862, rate: 1.0, status: "active" },
  ]},
  { name: "Цех гальвано-порошковых покрытий", employees: [
    { name: "Павлухин Игорь Юрьевич", position: "Маляр", salary: 22440, rate: 1.0, status: "active" },
    { name: "Плетнева Наталья Сергеевна", position: "Маляр", salary: 22440, rate: 1.0, status: "active" },
    { name: "Полынова Галина Васильевна", position: "Маляр", salary: 22440, rate: 1.0, status: "active" },
    { name: "Футин Андрей Геннадьевич", position: "Маляр", salary: 22440, rate: 1.0, status: "active" },
    { name: "Хивинцева Лариса Анатольевна", position: "Маляр", salary: 22440, rate: 1.0, status: "active" },
    { name: "Муратова Елена Анатольевна", position: "Мастер", salary: 15231, rate: 1.0, status: "active" },
    { name: "Храмов Юрий Владимирович", position: "Мойщик-сушильщик металла", salary: 19242, rate: 1.0, status: "active" },
    { name: "Гурина Татьяна Викторовна", position: "Подсобный рабочий", salary: 19242, rate: 1.0, status: "active" },
  ]},
  { name: "Отдел управления персоналом", employees: [
    { name: "Куликова Елена Васильевна", position: "Ведущий менеджер по персоналу", salary: 34483, rate: 1.0, status: "active" },
    { name: "Некрасов Алексей Владимирович", position: "Руководитель отдела управления персоналом", salary: 66115, rate: 1.0, status: "active" },
  ]},
  { name: "Дирекция", employees: [
    { name: "Зубков Александр Викторович", position: "Генеральный директор", salary: 143680, rate: 1.0, status: "active" },
    { name: "Ушаков Сергей Анатольевич", position: "Директор по производству", salary: 86207, rate: 1.0, status: "active" },
    { name: "Клоков Эдуард Игоревич", position: "Заместитель генерального директора по безопасности", salary: 57472, rate: 1.0, status: "active" },
    { name: "Веркина Юлия Николаевна", position: "Заместитель генерального директора по финансам и экономике", salary: 74736, rate: 1.0, status: "active" },
    { name: "Шурупов Дмитрий Васильевич", position: "Исполнительный директор", salary: 344828, rate: 0.5, status: "internal_plurality" },
  ]},
  { name: "Отдел главного конструктора", employees: [
    { name: "Митраков Михаил Владимирович", position: "Ведущий инженер-конструктор 2 категории", salary: 51724, rate: 1.0, status: "active" },
    { name: "Николаев Александр Юрьевич", position: "Ведущий инженер-конструктор 3 категории", salary: 33046, rate: 1.0, status: "active" },
    { name: "Исаева Наталья Матвеевна", position: "Ведущий инженер-конструктор по разработке сопутствующей документации", salary: 23000, rate: 1.0, status: "active" },
    { name: "Родимов Виктор Анатольевич", position: "Ведущий инженер-схемотехник", salary: 45998, rate: 1.0, status: "active" },
    { name: "Ошкин Евгений Валерьевич", position: "Главный конструктор", salary: 88500, rate: 1.0, status: "active" },
    { name: "Усыскин Лев Лазаревич", position: "Инженер по сертификации и метрологии", salary: 24683, rate: 1.0, status: "active" },
    { name: "Евстифеева Ирина Ивановна", position: "Инженер-конструктор 1 кат.", salary: 23000, rate: 1.0, status: "active" },
  ]},
  { name: "Планово-экономический отдел (ПЭО)", employees: [
    { name: "Пахомов Дмитрий Николаевич", position: "Инженер - экономист", salary: 37357, rate: 1.0, status: "active" },
    { name: "Позднякова Надежда Петровна", position: "Инженер - экономист по планированию", salary: 37357, rate: 1.0, status: "active" },
    { name: "Мозалёва Инна Васильевна", position: "Начальник планово-экономического отдела", salary: 57472, rate: 1.0, status: "active" },
  ]},
  { name: "Отдел материально-технического снабжения", employees: [
    { name: "Соснова Алла Юрьевна", position: "Начальник отдела", salary: 66115, rate: 1.0, status: "active" },
    { name: "Калинина Елена Алексеевна", position: "Начальник складского комплекса", salary: 38625, rate: 1.0, status: "active" },
    { name: "Гириев Алексей Евгеньевич", position: "Такелажник", salary: 19242, rate: 1.0, status: "active" },
  ]},
  { name: "Сборочный цех", employees: [
    { name: "Кливиткина Юлия Ивановна", position: "Ведущий кладовщик", salary: 34483, rate: 1.0, status: "active" },
    { name: "Храмова Ирина Ивановна", position: "Начальник цеха", salary: 63219, rate: 1.0, status: "active" },
    { name: "Костылев Дмитрий Александрович", position: "Оператор машин и установок по производству изделий из пластмасс", salary: 28736, rate: 1.0, status: "active" },
  ]},
  { name: "Сборочно-монтажный участок", employees: [
    { name: "Денисов Сергей Николаевич", position: "Бригадир монтажников РЭА и П", salary: 51725, rate: 1.0, status: "active" },
    { name: "Кузина Вера Алексеевна", position: "Бригадир операторов технологических установок", salary: 28736, rate: 1.0, status: "active" },
    { name: "Василенко Сергей Александрович", position: "Слесарь-сборщик  РЭА и приборов", salary: 22440, rate: 1.0, status: "active" },
    { name: "Домарев Илья Александрович", position: "Слесарь-сборщик  РЭА и приборов", salary: 22440, rate: 1.0, status: "active" },
    { name: "Карабут Константин Александрович", position: "Слесарь-сборщик  РЭА и приборов", salary: 22440, rate: 1.0, status: "active" },
    { name: "Павлов Александр Валерьевич", position: "Слесарь-сборщик  РЭА и приборов", salary: 22440, rate: 1.0, status: "active" },
    { name: "Сорокин Геннадий Анатольевич", position: "Слесарь-сборщик  РЭА и приборов", salary: 22440, rate: 1.0, status: "active" },
    { name: "Чикунов Андрей Александрович", position: "Слесарь-сборщик  РЭА и приборов", salary: 22440, rate: 1.0, status: "active" },
    { name: "Кузина Татьяна Викторовна", position: "Комплектовщик изделий и инструмента", salary: 22989, rate: 1.0, status: "active" },
    { name: "Сухарникова Анна Михайловна", position: "Монтажник РЭА и приборов 3 разряда", salary: 28746, rate: 1.0, status: "active" },
    { name: "Ширмухаметова Райся Анварбековна", position: "Монтажник РЭА и приборов 4 разряда", salary: 34483, rate: 1.0, status: "active" },
    { name: "Сафаева Наталья Борисовна", position: "Монтажник электротехнических устройств и кабелей 5 разряда", salary: 40230, rate: 1.0, status: "active" },
    { name: "Кобяковская Елена Анатольевна", position: "Оператор технологических установок", salary: 22989, rate: 1.0, status: "active" },
    { name: "Кочетков Сергей Иванович", position: "Оператор технологических установок", salary: 22989, rate: 1.0, status: "active" },
    { name: "Сучкова Людмила Владиславовна", position: "Оператор технологических установок", salary: 22989, rate: 1.0, status: "active" },
    { name: "Гордиенко Валентина Степановна", position: "Оператор УЗУ", salary: 23480, rate: 1.0, status: "active" },
    { name: "Крючков Вячеслав Николаевич", position: "Регулировщик РЭА и приборов", salary: 20690, rate: 1.0, status: "active" },
    { name: "Бушуев Александр Валерьевич", position: "Такелажник", salary: 19242, rate: 1.0, status: "active" },
    { name: "Власова Галина Михайловна", position: "Укладчик-упаковщик", salary: 23480, rate: 1.0, status: "active" },
    { name: "Матюхин Алексей Юрьевич", position: "Оператор координатного манипулятора", salary: 34483, rate: 1.0, status: "active" },
  ]},
  { name: "Участок регулировки и тестирования оборудования", employees: [
    { name: "Шляхин Роман Владиленович", position: "Регулировщик РЭА и приборов", salary: 20690, rate: 1.0, status: "active" },
  ]},
  { name: "Механический цех", employees: [
    { name: "Гришаев Сергей Борисович", position: "Наладчик холодноштамповочного оборудования", salary: 28737, rate: 1.0, status: "active" },
    { name: "Егорычева Мария Анатольевна", position: "Начальник участка механической обработки", salary: 31650, rate: 1.0, status: "active" },
    { name: "Бажанов Александр Анатольевич", position: "Оператор станков с ПУ", salary: 420, rate: 1.0, status: "active" },
    { name: "Бажанов Андрей Александрович", position: "Оператор станков с ПУ", salary: 420, rate: 1.0, status: "active" },
    { name: "Евстифеев Роман Владимирович", position: "Оператор станков с ПУ", salary: 600, rate: 1.0, status: "active" },
    { name: "Капранов Роман Владимирович", position: "Оператор станков с ПУ", salary: 600, rate: 1.0, status: "active" },
    { name: "Сухов Алексей Алексеевич", position: "Оператор станков с ПУ", salary: 600, rate: 1.0, status: "active" },
    { name: "Аверин Максим Александрович", position: "Слесарь механосборочных работ", salary: 38484, rate: 1.0, status: "active" },
    { name: "Видюлин Игорь Вениаминович", position: "Слесарь механосборочных работ", salary: 250, rate: 1.0, status: "active" },
    { name: "Волков Михаил Александрович", position: "Слесарь механосборочных работ", salary: 38483, rate: 1.0, status: "active" },
    { name: "Камнев Эдуард Иванович", position: "Слесарь механосборочных работ", salary: 250, rate: 1.0, status: "active" },
    { name: "Немов Александр Михайлович", position: "Слесарь механосборочных работ", salary: 38483, rate: 1.0, status: "active" },
    { name: "Шишкарев Василий Игоревич", position: "Слесарь механосборочных работ", salary: 402, rate: 1.0, status: "active" },
    { name: "Усанов Николай Викторович", position: "Такелажник", salary: 11495, rate: 1.0, status: "active" },
    { name: "Чикучинова Екатерина Александровна", position: "Токарь-револьверщик", salary: 7232, rate: 1.0, status: "active" },
    { name: "Аверин Андрей Максимович", position: "Электросварщик ручной сварки", salary: 517, rate: 1.0, status: "active" },
    { name: "Амелькин Дмитрий Леонидович", position: "Электросварщик ручной сварки", salary: 517, rate: 1.0, status: "active" },
    { name: "Архипов Сергей Владимирович", position: "Электросварщик ручной сварки", salary: 517, rate: 1.0, status: "active" },
    { name: "Кулишин Иван Васильевич", position: "Электросварщик ручной сварки", salary: 517, rate: 1.0, status: "active" },
  ]},
  { name: "Инструментальный цех (кооперация)", employees: [
    { name: "Блудова Татьяна Ивановна", position: "Начальник цеха", salary: 46000, rate: 1.0, status: "active" },
    { name: "Донской Михаил Сергеевич", position: "Разносчик деталей и материалов", salary: 19242, rate: 1.0, status: "active" },
    { name: "Демин Александр Евгеньевич", position: "Слесарь-инструментальщик", salary: 22440, rate: 1.0, status: "active" },
    { name: "Мальков Александр Иванович", position: "Слесарь-инструментальщик", salary: 22440, rate: 1.0, status: "active" },
    { name: "Волобуев Евгений Алексеевич", position: "Токарь", salary: 22440, rate: 1.0, status: "active" },
    { name: "Дрыкин Валерий Владимирович", position: "Токарь", salary: 22440, rate: 1.0, status: "active" },
    { name: "Моисеев Александр Петрович", position: "Токарь", salary: 22440, rate: 0.5, status: "internal_plurality" },
    { name: "Блудов Денис Владимирович", position: "Фрезеровщик", salary: 22440, rate: 1.0, status: "active" },
    { name: "Николашин Василий Иванович", position: "Шлифовщик (занятый на обдирке, точке, резке, шлифовке мет. изд. и инстр. абразивными кругам сух спос", salary: 22440, rate: 1.0, status: "active" },
    { name: "Бугров Александр Сергеевич", position: "Электроэрозионист", salary: 3450, rate: 1.0, status: "active" },
  ]},
  { name: "Отдел технического контроля", employees: [
    { name: "Бубнова Василина Николаевна", position: "Инженер-лаборант", salary: 24500, rate: 1.0, status: "active" },
    { name: "Серавкина Людмила Анатольевна", position: "Контролер деталей и приборов", salary: 24000, rate: 1.0, status: "active" },
    { name: "Локтева Мария Владимировна", position: "Контролер станочных и слесарных работ", salary: 24000, rate: 1.0, status: "active" },
    { name: "Слабодчикова Оксана Адольфовна", position: "Контрольный мастер", salary: 27200, rate: 1.0, status: "active" },
  ]},
  { name: "Отдел главного технолога", employees: [
    { name: "Волтухов Дмитрий Владимирович", position: "Ведущий инженер по внедрению новых технологий", salary: 54605, rate: 1.0, status: "active" },
    { name: "Дерюгина Людмила Николаевна", position: "Инженер", salary: 23000, rate: 1.0, status: "active" },
    { name: "Юдаев Андрей Викторович", position: "Инженер - технолог", salary: 20115, rate: 1.0, status: "active" },
    { name: "Ушакова Жанна Викторовна", position: "Инженер-технолог 2 кат.", salary: 19242, rate: 1.0, status: "active" },
    { name: "Романова Инна Юрьевна", position: "Инженер-технолог по покраске и гальванике", salary: 31610, rate: 1.0, status: "active" },
    { name: "Ледяева Юлия Владимировна", position: "Оператор ввода базы данных", salary: 20115, rate: 1.0, status: "active" },
  ]},
  { name: "Коммерческий отдел", employees: [
    { name: "Гусева Татьяна Николаевна", position: "Руководитель коммерческого отдела", salary: 66115, rate: 1.0, status: "active" },
    { name: "Чечик Елена Александровна", position: "Руководитель проектов (коммерческий отдел)", salary: 45978, rate: 1.0, status: "active" },
  ]},
  { name: "Участок сбыта", employees: [
    { name: "Лашина Галина Александровна", position: "Инженер по логистике", salary: 25865, rate: 1.0, status: "active" },
    { name: "Савельева Татьяна Владимировна", position: "Начальник участка", salary: 45978, rate: 1.0, status: "active" },
  ]},
  { name: "Склад готовой продукции", employees: [
    { name: "Чмихун Анна Александровна", position: "Заведующий складом готовой продукции", salary: 23000, rate: 1.0, status: "active" },
  ]},
  { name: "Транспортный участок", employees: [
    { name: "Горбин Александр Владимирович", position: "Водитель автомобиля", salary: 33030, rate: 1.0, status: "active" },
    { name: "Комаров Александр Николаевич", position: "Водитель грузового автомобиля", salary: 33030, rate: 1.0, status: "active" },
  ]},
  { name: "Отдел информационных технологий", employees: [
    { name: "Жогин Борис Юрьевич", position: "Начальник отдела информационных технологий", salary: 54598, rate: 1.0, status: "active" },
  ]},
  { name: "Отдел контрольно-пропускного режима", employees: [
    { name: "Акульшин Анатолий Александрович", position: "Контролер (ОКПР)", salary: 3679, rate: 1.0, status: "active" },
    { name: "Ефремов Роман Анатольевич", position: "Контролер (ОКПР)", salary: 3679, rate: 1.0, status: "active" },
    { name: "Кудрявцев Сергей Александрович", position: "Контролер (ОКПР)", salary: 3679, rate: 1.0, status: "active" },
    { name: "Ефимов Николай Юрьевич", position: "Старший контролер (ОКПР)", salary: 4253, rate: 1.0, status: "active" },
    { name: "Матвеев Александр Павлович", position: "Старший контролер (ОКПР)", salary: 4253, rate: 1.0, status: "active" },
    { name: "Сухов Роман Викторович", position: "Старший контролер (ОКПР)", salary: 4253, rate: 1.0, status: "active" },
    { name: "Чугунов Владислав Владимирович", position: "Старший контролер (ОКПР)", salary: 4253, rate: 1.0, status: "active" },
  ]},
  { name: "Отдел технического маркетинга и сервисного обслуживания", employees: [
    { name: "Серов Алексей Викторович", position: "Инженер", salary: 31610, rate: 1.0, status: "active" },
    { name: "Лавров Сергей Александрович", position: "Инженер по сервисному обслуживанию", salary: 31610, rate: 1.0, status: "active" },
  ]},
  { name: "Ремонтно-техническая служба", employees: [
    { name: "Пронин Сергей Владимирович", position: "Бригадир электромонтеров", salary: 31650, rate: 1.0, status: "active" },
    { name: "Сафрошкин Игорь Александрович", position: "Инженер по охране труда и промышленной безопаснности", salary: 34483, rate: 1.0, status: "active" },
    { name: "Макаров Вадим Анатольевич", position: "Плотник", salary: 36205, rate: 1.0, status: "active" },
    { name: "Храмцов Валерий Николаевич", position: "Слесарь по ремонту оборудования", salary: 2500, rate: 1.0, status: "active" },
    { name: "Манушкин Владимир Иванович", position: "Слесарь-ремонтник", salary: 24425, rate: 1.0, status: "active" },
    { name: "Воробьев Альберт Иванович", position: "Слесарь-сантехник", salary: 120, rate: 1.0, status: "active" },
    { name: "Илюхин Алексей Николаевич", position: "Слесарь-сантехник", salary: 120, rate: 1.0, status: "active" },
    { name: "Рожков Владимир Александрович", position: "Слесарь-сантехник", salary: 120, rate: 1.0, status: "active" },
    { name: "Туркин Николай Григорьевич", position: "Слесарь-сантехник", salary: 120, rate: 1.0, status: "active" },
    { name: "Астахова Светлана Андреевна", position: "Уборщик производственных и служебных помещений", salary: 19242, rate: 0.5, status: "active" },
    { name: "Иванова Ирина Валентиновна", position: "Уборщик производственных и служебных помещений", salary: 19242, rate: 1.0, status: "active" },
    { name: "Чикучинова Екатерина Александровна", position: "Уборщик производственных и служебных помещений", salary: 19242, rate: 0.5, status: "internal_plurality" },
    { name: "Неумывакин Юрий Васильевич", position: "Главный инженер", salary: 74713, rate: 1.0, status: "active" },
  ]},
];

/** Построить узлы из штатного расписания 2025 года */
export function build2025SeedNodes(): OrgNode[] {
  const nodes: OrgNode[] = [];
  const rootId = makeId("company");
  nodes.push({
    id: rootId,
    type: "company",
    name: 'АО "Интеркросс" (2025)',
    parentId: null,
    collapsed: false,
  });

  for (const dept of SEED_2025) {
    const deptId = makeId("dept");
    const charter = getDeptCharter(dept.name);
    nodes.push({
      id: deptId,
      type: "department",
      name: dept.name,
      parentId: rootId,
      collapsed: false,
      shortDescription: charter?.shortDescription,
      fullCharter: charter?.fullCharter,
    });

    // Группируем сотрудников по должности
    const positionsMap = new Map<string, typeof dept.employees>();
    for (const emp of dept.employees) {
      if (!positionsMap.has(emp.position)) positionsMap.set(emp.position, []);
      positionsMap.get(emp.position)!.push(emp);
    }

    for (const [positionName, employees] of positionsMap) {
      const positionId = makeId("pos");
      const salary = employees[0]?.salary ?? guessSalaryByPosition(positionName, dept.name);
      const plannedRate = employees.reduce((s, e) => s + e.rate, 0);
      const instruction = getPositionInstruction(positionName);
      nodes.push({
        id: positionId,
        type: "position",
        name: positionName,
        parentId: deptId,
        plannedRate: Math.round(plannedRate * 100) / 100,
        salary,
        allowances: 0,
        collapsed: false,
        instructionShort: instruction?.shortDescription,
        instructionFull: instruction?.fullInstruction,
      });

      for (const emp of employees) {
        const employeeId = makeId("emp");
        nodes.push({
          id: employeeId,
          type: "employee",
          name: emp.name,
          parentId: positionId,
          rate: emp.rate,
          status: emp.status as OrgNode["status"],
        });
      }
    }
  }

  return nodes;
}
