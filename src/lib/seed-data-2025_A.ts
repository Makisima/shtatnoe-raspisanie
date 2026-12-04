/**
 * Штатное расписание АО «Интеркросс» на 31.12.2025 (128 сотрудников, 23 подразделения).
 * Сгенерировано из файла «Штатная расстановка на 31.12.2025.xlsx».
 */
import type { OrgNode } from "./types";
import { makeId, guessSalaryByPosition, cleanName, guessStatus } from "./seed-data_A";
import { getDeptCharter, getPositionInstruction } from "./charters";

interface Dept2025 {
  name: string;
  employees: { name: string; position: string; salary: number; rate: number; status: string }[];
}

const SEED_2025: Dept2025[] = [
  { name: "Бухгалтерия", employees: [
    { name: "Юрьева Алина Георгиевна", position: "Бухгалтер", salary: 75863, rate: 1.0, status: "active" },
    { name: "Лебедева Анна Николаевна", position: "Ведущий бухгалтер", salary: 86400, rate: 0.5, status: "internal_plurality" },
    { name: "Афанасьев Михаил Игоревич", position: "Главный бухгалтер", salary: 114943, rate: 1.0, status: "active" },
  ]},
  { name: "Производственно-диспетчерский отдел (ПДО)", employees: [
    { name: "Журавлёва Виктория Эдуардовна", position: "Инженер по организации производства", salary: 25875, rate: 1.0, status: "active" },
    { name: "Баранова Антонина Эдуардовна", position: "Начальник производственно-диспетчерского отдела", salary: 68966, rate: 1.0, status: "active" },
    { name: "Тимофеева Алина Георгиевна", position: "Старший инженер-диспетчер", salary: 30471, rate: 1.0, status: "active" },
    { name: "Парфёнов Василий Степанович", position: "Такелажник", salary: 25862, rate: 1.0, status: "active" },
  ]},
  { name: "Цех гальвано-порошковых покрытий", employees: [
    { name: "Дмитриев Егор Игоревич", position: "Маляр", salary: 22440, rate: 1.0, status: "active" },
    { name: "Филиппова Карина Георгиевна", position: "Маляр", salary: 22440, rate: 1.0, status: "active" },
    { name: "Филимонова Антонина Евгениевна", position: "Маляр", salary: 22440, rate: 1.0, status: "active" },
    { name: "Богданов Дмитрий Захарович", position: "Маляр", salary: 22440, rate: 1.0, status: "active" },
    { name: "Семёнова Антонина Николаевна", position: "Маляр", salary: 22440, rate: 1.0, status: "active" },
    { name: "Фомина Александра Николаевна", position: "Мастер", salary: 15231, rate: 1.0, status: "active" },
    { name: "Семёнов Степан Алексеевич", position: "Мойщик-сушильщик металла", salary: 19242, rate: 1.0, status: "active" },
    { name: "Савельева Карина Эдуардовна", position: "Подсобный рабочий", salary: 19242, rate: 1.0, status: "active" },
  ]},
  { name: "Отдел управления персоналом", employees: [
    { name: "Егорова Елизавета Евгениевна", position: "Ведущий менеджер по персоналу", salary: 34483, rate: 1.0, status: "active" },
    { name: "Фролов Валентин Игоревич", position: "Руководитель отдела управления персоналом", salary: 66115, rate: 1.0, status: "active" },
  ]},
  { name: "Дирекция", employees: [
    { name: "Лазарев Кирилл Степанович", position: "Генеральный директор", salary: 143680, rate: 1.0, status: "active" },
    { name: "Рыбин Виталий Степанович", position: "Директор по производству", salary: 86207, rate: 1.0, status: "active" },
    { name: "Назаров Валерий Алексеевич", position: "Заместитель генерального директора по безопасности", salary: 57472, rate: 1.0, status: "active" },
    { name: "Сорокина Антонина Георгиевна", position: "Заместитель генерального директора по финансам и экономике", salary: 74736, rate: 1.0, status: "active" },
    { name: "Ширяев Ярослав Алексеевич", position: "Исполнительный директор", salary: 344828, rate: 0.5, status: "internal_plurality" },
  ]},
  { name: "Отдел главного конструктора", employees: [
    { name: "Фомин Антон Игоревич", position: "Ведущий инженер-конструктор 2 категории", salary: 51724, rate: 1.0, status: "active" },
    { name: "Лебедев Вадим Алексеевич", position: "Ведущий инженер-конструктор 3 категории", salary: 33046, rate: 1.0, status: "active" },
    { name: "Цветкова Елизавета Георгиевна", position: "Ведущий инженер-конструктор по разработке сопутствующей документации", salary: 23000, rate: 1.0, status: "active" },
    { name: "Юрьев Михаил Игоревич", position: "Ведущий инженер-схемотехник", salary: 45998, rate: 1.0, status: "active" },
    { name: "Савельев Артём Захарович", position: "Главный конструктор", salary: 88500, rate: 1.0, status: "active" },
    { name: "Васильев Геннадий Игоревич", position: "Инженер по сертификации и метрологии", salary: 24683, rate: 1.0, status: "active" },
    { name: "Комарова Карина Георгиевна", position: "Инженер-конструктор 1 кат.", salary: 23000, rate: 1.0, status: "active" },
  ]},
  { name: "Планово-экономический отдел (ПЭО)", employees: [
    { name: "Филимонов Анатолий Захарович", position: "Инженер - экономист", salary: 37357, rate: 1.0, status: "active" },
    { name: "Соловьёва Анна Эдуардовна", position: "Инженер - экономист по планированию", salary: 37357, rate: 1.0, status: "active" },
    { name: "Кулакова Виктория Евгениевна", position: "Начальник планово-экономического отдела", salary: 57472, rate: 1.0, status: "active" },
  ]},
  { name: "Отдел материально-технического снабжения", employees: [
    { name: "Короткова Анна Николаевна", position: "Начальник отдела", salary: 66115, rate: 1.0, status: "active" },
    { name: "Ковалёва Виктория Эдуардовна", position: "Начальник складского комплекса", salary: 38625, rate: 1.0, status: "active" },
    { name: "Рязанцев Станислав Алексеевич", position: "Такелажник", salary: 19242, rate: 1.0, status: "active" },
  ]},
  { name: "Сборочный цех", employees: [
    { name: "Сергеева Анна Георгиевна", position: "Ведущий кладовщик", salary: 34483, rate: 1.0, status: "active" },
    { name: "Котова Алина Георгиевна", position: "Начальник цеха", salary: 63219, rate: 1.0, status: "active" },
    { name: "Михайлов Юрий Игоревич", position: "Оператор машин и установок по производству изделий из пластмасс", salary: 28736, rate: 1.0, status: "active" },
  ]},
  { name: "Сборочно-монтажный участок", employees: [
    { name: "Севостьянов Георгий Степанович", position: "Бригадир монтажников РЭА и П", salary: 51725, rate: 1.0, status: "active" },
    { name: "Куприянова Антонина Георгиевна", position: "Бригадир операторов технологических установок", salary: 28736, rate: 1.0, status: "active" },
    { name: "Смирнов Геннадий Игоревич", position: "Слесарь-сборщик  РЭА и приборов", salary: 22440, rate: 1.0, status: "active" },
    { name: "Максимов Николай Захарович", position: "Слесарь-сборщик  РЭА и приборов", salary: 22440, rate: 1.0, status: "active" },
    { name: "Трифонов Илья Степанович", position: "Слесарь-сборщик  РЭА и приборов", salary: 22440, rate: 1.0, status: "active" },
    { name: "Силин Матвей Алексеевич", position: "Слесарь-сборщик  РЭА и приборов", salary: 22440, rate: 1.0, status: "active" },
    { name: "Щербаков Борис Степанович", position: "Слесарь-сборщик  РЭА и приборов", salary: 22440, rate: 1.0, status: "active" },
    { name: "Орлов Владимир Игоревич", position: "Слесарь-сборщик  РЭА и приборов", salary: 22440, rate: 1.0, status: "active" },
    { name: "Рыбина Алина Эдуардовна", position: "Комплектовщик изделий и инструмента", salary: 22989, rate: 1.0, status: "active" },
    { name: "Андреева Алина Эдуардовна", position: "Монтажник РЭА и приборов 3 разряда", salary: 28746, rate: 1.0, status: "active" },
    { name: "Соколова Карина Георгиевна", position: "Монтажник РЭА и приборов 4 разряда", salary: 34483, rate: 1.0, status: "active" },
    { name: "Артемьева Анна Георгиевна", position: "Монтажник электротехнических устройств и кабелей 5 разряда", salary: 40230, rate: 1.0, status: "active" },
    { name: "Парфёнова Алина Евгениевна", position: "Оператор технологических установок", salary: 22989, rate: 1.0, status: "active" },
    { name: "Гаврилов Виктор Степанович", position: "Оператор технологических установок", salary: 22989, rate: 1.0, status: "active" },
    { name: "Миронова Елизавета Евгениевна", position: "Оператор технологических установок", salary: 22989, rate: 1.0, status: "active" },
    { name: "Попова Александра Георгиевна", position: "Оператор УЗУ", salary: 23480, rate: 1.0, status: "active" },
    { name: "Павлов Борис Степанович", position: "Регулировщик РЭА и приборов", salary: 20690, rate: 1.0, status: "active" },
    { name: "Ширяев Леонид Алексеевич", position: "Такелажник", salary: 19242, rate: 1.0, status: "active" },
    { name: "Шилова Алина Эдуардовна", position: "Укладчик-упаковщик", salary: 23480, rate: 1.0, status: "active" },
    { name: "Геннадиев Георгий Степанович", position: "Оператор координатного манипулятора", salary: 34483, rate: 1.0, status: "active" },
  ]},
  { name: "Участок регулировки и тестирования оборудования", employees: [
    { name: "Котов Иван Степанович", position: "Регулировщик РЭА и приборов", salary: 20690, rate: 1.0, status: "active" },
  ]},
  { name: "Механический цех", employees: [
    { name: "Савин Андрей Захарович", position: "Наладчик холодноштамповочного оборудования", salary: 28737, rate: 1.0, status: "active" },
    { name: "Ефремова Анна Эдуардовна", position: "Начальник участка механической обработки", salary: 31650, rate: 1.0, status: "active" },
    { name: "Романов Никита Алексеевич", position: "Оператор станков с ПУ", salary: 420, rate: 1.0, status: "active" },
    { name: "Сидоров Александр Игоревич", position: "Оператор станков с ПУ", salary: 420, rate: 1.0, status: "active" },
    { name: "Зиновьев Валентин Игоревич", position: "Оператор станков с ПУ", salary: 600, rate: 1.0, status: "active" },
    { name: "Карпов Пётр Игоревич", position: "Оператор станков с ПУ", salary: 600, rate: 1.0, status: "active" },
    { name: "Ефимов Тимур Алексеевич", position: "Оператор станков с ПУ", salary: 600, rate: 1.0, status: "active" },
    { name: "Тарасов Михаил Игоревич", position: "Слесарь механосборочных работ", salary: 38484, rate: 1.0, status: "active" },
    { name: "Мартынов Виталий Степанович", position: "Слесарь механосборочных работ", salary: 250, rate: 1.0, status: "active" },
    { name: "Степанов Дмитрий Захарович", position: "Слесарь механосборочных работ", salary: 38483, rate: 1.0, status: "active" },
    { name: "Григорьев Иннокентий Алексеевич", position: "Слесарь механосборочных работ", salary: 250, rate: 1.0, status: "active" },
    { name: "Мамонтов Вячеслав Степанович", position: "Слесарь механосборочных работ", salary: 38483, rate: 1.0, status: "active" },
    { name: "Жуков Николай Захарович", position: "Слесарь механосборочных работ", salary: 402, rate: 1.0, status: "active" },
    { name: "Анисимов Леонид Алексеевич", position: "Такелажник", salary: 11495, rate: 1.0, status: "active" },
    { name: "Дмитриева Виктория Евгениевна", position: "Токарь-револьверщик", salary: 7232, rate: 1.0, status: "active" },
    { name: "Семёнов Валерий Алексеевич", position: "Электросварщик ручной сварки", salary: 517, rate: 1.0, status: "active" },
    { name: "Никифоров Аркадий Захарович", position: "Электросварщик ручной сварки", salary: 517, rate: 1.0, status: "active" },
    { name: "Поляков Виктор Степанович", position: "Электросварщик ручной сварки", salary: 517, rate: 1.0, status: "active" },
    { name: "Ильин Константин Степанович", position: "Электросварщик ручной сварки", salary: 517, rate: 1.0, status: "active" },
  ]},
  { name: "Инструментальный цех (кооперация)", employees: [
    { name: "Богданова Виктория Георгиевна", position: "Начальник цеха", salary: 46000, rate: 1.0, status: "active" },
    { name: "Яшин Тимофей Алексеевич", position: "Разносчик деталей и материалов", salary: 19242, rate: 1.0, status: "active" },
    { name: "Дроздов Денис Игоревич", position: "Слесарь-инструментальщик", salary: 22440, rate: 1.0, status: "active" },
    { name: "Комаров Роман Захарович", position: "Слесарь-инструментальщик", salary: 22440, rate: 1.0, status: "active" },
    { name: "Андреев Степан Алексеевич", position: "Токарь", salary: 22440, rate: 1.0, status: "active" },
    { name: "Казаков Евгений Захарович", position: "Токарь", salary: 22440, rate: 1.0, status: "active" },
    { name: "Герасимов Иван Степанович", position: "Токарь", salary: 22440, rate: 0.5, status: "internal_plurality" },
    { name: "Жуков Марк Захарович", position: "Фрезеровщик", salary: 22440, rate: 1.0, status: "active" },
    { name: "Хохлов Владислав Игоревич", position: "Шлифовщик (занятый на обдирке, точке, резке, шлифовке мет. изд. и инстр. абразивными кругам сух спос", salary: 22440, rate: 1.0, status: "active" },
    { name: "Котов Константин Степанович", position: "Электроэрозионист", salary: 3450, rate: 1.0, status: "active" },
  ]},
  { name: "Отдел технического контроля", employees: [
    { name: "Гуляева Карина Евгениевна", position: "Инженер-лаборант", salary: 24500, rate: 1.0, status: "active" },
    { name: "Виноградова Елизавета Николаевна", position: "Контролер деталей и приборов", salary: 24000, rate: 1.0, status: "active" },
    { name: "Власова Карина Эдуардовна", position: "Контролер станочных и слесарных работ", salary: 24000, rate: 1.0, status: "active" },
    { name: "Казакова Карина Евгениевна", position: "Контрольный мастер", salary: 27200, rate: 1.0, status: "active" },
  ]},
  { name: "Отдел главного технолога", employees: [
    { name: "Титов Василий Степанович", position: "Ведущий инженер по внедрению новых технологий", salary: 54605, rate: 1.0, status: "active" },
    { name: "Третьякова Елизавета Эдуардовна", position: "Инженер", salary: 23000, rate: 1.0, status: "active" },
    { name: "Смирнов Валентин Игоревич", position: "Инженер - технолог", salary: 20115, rate: 1.0, status: "active" },
    { name: "Светлова Александра Георгиевна", position: "Инженер-технолог 2 кат.", salary: 19242, rate: 1.0, status: "active" },
    { name: "Антонова Алина Николаевна", position: "Инженер-технолог по покраске и гальванике", salary: 31610, rate: 1.0, status: "active" },
    { name: "Самойлова Александра Георгиевна", position: "Оператор ввода базы данных", salary: 20115, rate: 1.0, status: "active" },
  ]},
  { name: "Коммерческий отдел", employees: [
    { name: "Трофимова Анна Евгениевна", position: "Руководитель коммерческого отдела", salary: 66115, rate: 1.0, status: "active" },
    { name: "Шашкова Елизавета Эдуардовна", position: "Руководитель проектов (коммерческий отдел)", salary: 45978, rate: 1.0, status: "active" },
  ]},
  { name: "Участок сбыта", employees: [
    { name: "Романова Виктория Николаевна", position: "Инженер по логистике", salary: 25865, rate: 1.0, status: "active" },
    { name: "Яковлева Александра Евгениевна", position: "Начальник участка", salary: 45978, rate: 1.0, status: "active" },
  ]},
  { name: "Склад готовой продукции", employees: [
    { name: "Пономарёва Александра Николаевна", position: "Заведующий складом готовой продукции", salary: 23000, rate: 1.0, status: "active" },
  ]},
  { name: "Транспортный участок", employees: [
    { name: "Баранов Владимир Игоревич", position: "Водитель автомобиля", salary: 33030, rate: 1.0, status: "active" },
    { name: "Матвеев Аркадий Захарович", position: "Водитель грузового автомобиля", salary: 33030, rate: 1.0, status: "active" },
  ]},
  { name: "Отдел информационных технологий", employees: [
    { name: "Киреев Владислав Игоревич", position: "Начальник отдела информационных технологий", salary: 54598, rate: 1.0, status: "active" },
  ]},
  { name: "Отдел контрольно-пропускного режима", employees: [
    { name: "Парфёнов Олег Степанович", position: "Контролер (ОКПР)", salary: 3679, rate: 1.0, status: "active" },
    { name: "Филиппов Вадим Алексеевич", position: "Контролер (ОКПР)", salary: 3679, rate: 1.0, status: "active" },
    { name: "Гуляев Тимур Алексеевич", position: "Контролер (ОКПР)", salary: 3679, rate: 1.0, status: "active" },
    { name: "Кабанов Алексей Захарович", position: "Старший контролер (ОКПР)", salary: 4253, rate: 1.0, status: "active" },
    { name: "Трофимов Денис Игоревич", position: "Старший контролер (ОКПР)", salary: 4253, rate: 1.0, status: "active" },
    { name: "Журавлёв Руслан Игоревич", position: "Старший контролер (ОКПР)", salary: 4253, rate: 1.0, status: "active" },
    { name: "Поляков Эдуард Степанович", position: "Старший контролер (ОКПР)", salary: 4253, rate: 1.0, status: "active" },
  ]},
  { name: "Отдел технического маркетинга и сервисного обслуживания", employees: [
    { name: "Новиков Виктор Степанович", position: "Инженер", salary: 31610, rate: 1.0, status: "active" },
    { name: "Виноградов Геннадий Игоревич", position: "Инженер по сервисному обслуживанию", salary: 31610, rate: 1.0, status: "active" },
  ]},
  { name: "Ремонтно-техническая служба", employees: [
    { name: "Харитонов Валерий Алексеевич", position: "Бригадир электромонтеров", salary: 31650, rate: 1.0, status: "active" },
    { name: "Бондарев Юрий Игоревич", position: "Инженер по охране труда и промышленной безопаснности", salary: 34483, rate: 1.0, status: "active" },
    { name: "Ковалёв Василий Степанович", position: "Плотник", salary: 36205, rate: 1.0, status: "active" },
    { name: "Тарасов Игорь Игоревич", position: "Слесарь по ремонту оборудования", salary: 2500, rate: 1.0, status: "active" },
    { name: "Краев Владимир Игоревич", position: "Слесарь-ремонтник", salary: 24425, rate: 1.0, status: "active" },
    { name: "Игнатьев Роман Захарович", position: "Слесарь-сантехник", salary: 120, rate: 1.0, status: "active" },
    { name: "Гордеев Егор Игоревич", position: "Слесарь-сантехник", salary: 120, rate: 1.0, status: "active" },
    { name: "Антонов Олег Степанович", position: "Слесарь-сантехник", salary: 120, rate: 1.0, status: "active" },
    { name: "Соловьёв Григорий Захарович", position: "Слесарь-сантехник", salary: 120, rate: 1.0, status: "active" },
    { name: "Никифорова Карина Николаевна", position: "Уборщик производственных и служебных помещений", salary: 19242, rate: 0.5, status: "active" },
    { name: "Яшина Антонина Евгениевна", position: "Уборщик производственных и служебных помещений", salary: 19242, rate: 1.0, status: "active" },
    { name: "Дмитриева Виктория Евгениевна", position: "Уборщик производственных и служебных помещений", salary: 19242, rate: 0.5, status: "internal_plurality" },
    { name: "Шилов Алексей Захарович", position: "Главный инженер", salary: 74713, rate: 1.0, status: "active" },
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
