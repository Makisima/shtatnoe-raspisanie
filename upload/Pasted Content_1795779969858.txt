import type { OrgNode, EmployeeStatus } from "./types";
import { getRealSalary } from "./real-salaries";
import { getDeptCharter, getPositionInstruction } from "./charters";

/** Короткий генератор идентификаторов (нам не нужен UUID для локального стора) */
let counter = 0;
export function makeId(prefix = "n"): string {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}_${counter.toString(36)}`;
}

/**
 * Получить оклад для должности.
 * Сначала пытаемся найти реальный оклад из Т-3 (real-salaries.ts).
 * Если не найден — используем эвристику по названию должности.
 */
export function guessSalaryByPosition(position: string, department?: string): number {
  // Сначала — реальные оклады из Т-3
  if (department) {
    const real = getRealSalary(department, position);
    if (real > 0) return real;
  }
  // Fallback — эвристика
  return guessSalaryByPositionHeuristic(position);
}

/**
 * Эвристика: подобрать вилку оклада по названию должности.
 * Возвращаемое значение — оклад на полную ставку (руб/мес).
 * Используется только если реальный оклад не найден в Т-3.
 */
function guessSalaryByPositionHeuristic(position: string): number {
  const p = position.toLowerCase();
  // Руководители высшего звена
  if (p.includes("генеральный директор")) return 380_000;
  if (p.includes("заместитель генерального директора")) return 300_000;
  if (p.includes("технический директор")) return 290_000;
  if (p.includes("директор по")) return 280_000;
  if (p.includes("представитель руководства по качеству")) return 240_000;
  if (p.includes("помощник генерального директора")) return 180_000;
  if (p.includes("руководитель отдела управления персоналом")) return 240_000;
  if (p.includes("руководитель отдела")) return 220_000;
  if (p.includes("главный энергетик")) return 220_000;
  if (p.includes("главный")) return 230_000;
  // Начальники
  if (p.includes("начальник цеха")) return 170_000;
  if (p.includes("начальник монтажных участков")) return 165_000;
  if (p.includes("начальник участка")) return 150_000;
  if (p.includes("начальник отдела")) return 145_000;
  if (p.includes("начальник бюро")) return 130_000;
  if (p.includes("начальник группы")) return 125_000;
  if (p.includes("начальник склада")) return 120_000;
  if (p.includes("заместитель начальника")) return 130_000;
  // Инженеры и ИТ
  if (p.includes("ведущий инженер-программист")) return 175_000;
  if (p.includes("ведущий инженер-конструктор")) return 165_000;
  if (p.includes("ведущий инженер-технолог")) return 155_000;
  if (p.includes("ведущий инженер по")) return 145_000;
  if (p.includes("ведущий бухгалтер по")) return 120_000;
  if (p.includes("ведущий бухгалтер")) return 110_000;
  if (p.includes("ведущий менеджер по персоналу")) return 115_000;
  if (p.includes("инженер-схемотехник")) return 140_000;
  if (p.includes("инженер-электроник") || p.includes("инженер - электроник")) return 120_000;
  if (p.includes("инженер-технолог 2 кат")) return 95_000;
  if (p.includes("инженер-технолог по")) return 110_000;
  if (p.includes("инженер-технолог")) return 95_000;
  if (p.includes("инженер - технолог") || p.includes("инженер-технолог")) return 95_000;
  if (p.includes("инженер - экономист")) return 95_000;
  if (p.includes("инженер-экономист")) return 95_000;
  if (p.includes("инженер по качеству")) return 90_000;
  if (p.includes("инженер по организации")) return 95_000;
  if (p.includes("инженер по обеспечению")) return 80_000;
  if (p.includes("инженер по сертификации")) return 95_000;
  if (p.includes("инженер по сервисному")) return 85_000;
  if (p.includes("инженер-лаборант")) return 75_000;
  if (p.includes("инженер-конструктор 1 кат")) return 110_000;
  if (p.includes("инженер-конструктор")) return 95_000;
  if (p.includes("старший инженер-диспетчер")) return 95_000;
  if (p.includes("старший инженер")) return 95_000;
  if (p.includes("старший контролер")) return 65_000;
  if (p.includes("старший диспетчер")) return 85_000;
  if (p.includes("руководитель проектов")) return 165_000;
  if (p.includes("экономист")) return 90_000;
  if (p.includes("бухгалтер")) return 90_000;
  if (p.includes("оператор ввода базы")) return 55_000;
  // Производственные рабочие
  if (p.includes("оператор станков с пу")) return 95_000;
  if (p.includes("оператор координатного")) return 95_000;
  if (p.includes("оператор технологических")) return 90_000;
  if (p.includes("оператор узу")) return 90_000;
  if (p.includes("наладчик станков")) return 130_000;
  if (p.includes("наладчик холодноштамповочного")) return 120_000;
  if (p.includes("слесарь-инструментальщик")) return 105_000;
  if (p.includes("слесарь механосборочных")) return 90_000;
  if (p.includes("слесарь-сборщик радиоэлектронной")) return 95_000;
  if (p.includes("слесарь-сборщик рэа")) return 95_000;
  if (p.includes("слесарь-сборщик рэа и приборов заготовительного")) return 95_000;
  if (p.includes("слесарь-сборщик")) return 90_000;
  if (p.includes("слесарь по ремонту")) return 80_000;
  if (p.includes("слесарь-ремонтник")) return 85_000;
  if (p.includes("слесарь-сантехник")) return 75_000;
  if (p.includes("электросварщик ручной сварки")) return 110_000;
  if (p.includes("электроэрозионист")) return 115_000;
  if (p.includes("токарь-револьверщик")) return 100_000;
  if (p.includes("токарь")) return 100_000;
  if (p.includes("фрезеровщик")) return 105_000;
  if (p.includes("шлифовщик")) return 105_000;
  if (p.includes("штамповщик")) return 90_000;
  if (p.includes("такелажник")) return 85_000;
  if (p.includes("маляр")) return 75_000;
  if (p.includes("монтажник рэа")) return 95_000;
  if (p.includes("слесарь-сборщик рэа")) return 95_000;
  if (p.includes("регулировщик рэа")) return 110_000;
  if (p.includes("кладовщик")) return 65_000;
  if (p.includes("комплектовщик")) return 65_000;
  if (p.includes("дефектовщик")) return 70_000;
  if (p.includes("маркировщик")) return 55_000;
  if (p.includes("укладчик-упаковщик")) return 50_000;
  if (p.includes("мойщик-сушильщик")) return 55_000;
  if (p.includes("подсобный рабочий")) return 50_000;
  if (p.includes("разносчик деталей")) return 50_000;
  if (p.includes("литейщик пластмасс")) return 75_000;
  if (p.includes("плотник")) return 75_000;
  if (p.includes("бригадир")) return 110_000;
  if (p.includes("контролер радиоэлектронной")) return 70_000;
  if (p.includes("контролер деталей")) return 60_000;
  if (p.includes("контролер станочных")) return 60_000;
  if (p.includes("контролер (окпр)")) return 55_000;
  if (p.includes("контролер")) return 55_000;
  if (p.includes("контрольный мастер")) return 110_000;
  if (p.includes("заведующий складом")) return 95_000;
  if (p.includes("мастер")) return 110_000;
  // Транспорт
  if (p.includes("водитель погрузчика")) return 75_000;
  if (p.includes("водитель грузового")) return 80_000;
  if (p.includes("водитель автомобиля")) return 70_000;
  if (p.includes("водитель")) return 70_000;
  // Прочее
  if (p.includes("уборщик")) return 38_000;
  if (p.includes("конструктор")) return 90_000;
  if (p.includes("инженер")) return 85_000;
  if (p.includes("менеджер")) return 90_000;
  return 70_000;
}

/** Определить статус по суффиксу в ФИО/должности */
export function guessStatus(
  fullName: string,
  position: string,
): EmployeeStatus {
  const s = `${fullName} ${position}`.toLowerCase();
  if (s.includes("(декрет)") || s.includes("декрет")) return "maternity";
  if (s.includes("оур до") || s.includes("отпуск по уходу")) return "parental_leave";
  if (s.includes("вн. совм.") || s.includes("(вн. совм.)")) return "internal_plurality";
  if (s.includes("совместитель") || s.includes("(совместитель)")) return "external_plurality";
  return "active";
}

/** Очистить ФИО от служебных суффиксов */
export function cleanName(name: string): string {
  return name
    .replace(/\(декрет\)/gi, "")
    .replace(/\(вн\. совм\.\)/gi, "")
    .replace(/\(совместитель\)/gi, "")
    .replace(/\(ОУР до 3-х л\)/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

interface SeedEmployee {
  position: string;
  name: string;
  rate: number;
}

interface SeedDepartment {
  name: string;
  employees: SeedEmployee[];
  /** Подразделения второго уровня (вложенные участки) */
  sub?: SeedDepartment[];
}

interface SeedData {
  company: string;
  departments: SeedDepartment[];
}

// Исходные данные из сообщения пользователя
const SEED: SeedData = {
  company: 'АО "Интеркросс"',
  departments: [
    {
      name: "Бухгалтерия",
      employees: [
        { position: "Ведущий бухгалтер", name: "Быкова Оксана Александровна", rate: 1 },
        { position: "Ведущий бухгалтер по заработной плате", name: "Данилова Ольга Константиновна", rate: 1 },
      ],
    },
    {
      name: "Группа внешнеэкономических закупок",
      employees: [
        { position: "Начальник группы", name: "Прокудин Алексей Сергеевич", rate: 1 },
      ],
    },
    {
      name: "Дирекция",
      employees: [
        { position: "Генеральный директор", name: "Боярский Кирилл Александрович", rate: 1 },
        { position: "Директор по персоналу", name: "Власова Олеся Владимировна", rate: 1 },
        { position: "Директор по производству", name: "Ушаков Сергей Анатольевич", rate: 1 },
        { position: "Заместитель генерального директора по безопасности", name: "Клоков Эдуард Игоревич", rate: 1 },
        { position: "Заместитель генерального директора по общим вопросам", name: "Зубков Александр Викторович", rate: 1 },
        { position: "Помощник генерального директора", name: "Яковлева Екатерина Юрьевна", rate: 1 },
        { position: "Представитель руководства по качеству", name: "Поздеев Евгений Владимирович", rate: 1 },
        { position: "Технический директор", name: "Марченко Андрей Вильямович", rate: 1 },
      ],
    },
    {
      name: "Инструментальный цех (кооперация)",
      employees: [
        { position: "Начальник цеха", name: "Блудова Татьяна Ивановна", rate: 1 },
        { position: "Оператор станков с ПУ", name: "Ивушкин Геннадий Анатольевич", rate: 1 },
        { position: "Разносчик деталей и материалов", name: "Донской Михаил Сергеевич", rate: 1 },
        { position: "Слесарь-инструментальщик", name: "Демин Александр Евгеньевич", rate: 1 },
        { position: "Слесарь-инструментальщик", name: "Мальков Александр Иванович", rate: 1 },
        { position: "Слесарь-инструментальщик", name: "Матвеев Александр Павлович", rate: 1 },
        { position: "Токарь", name: "Моисеев Александр Петрович", rate: 0.5 },
        { position: "Фрезеровщик", name: "Блудов Денис Владимирович", rate: 1 },
        { position: "Шлифовщик (занятый на обдирке, точке, резке, шлифовке мет. изд. и инстр. абразивными кругами сух. способ)", name: "Малявин Владимир Николаевич", rate: 1 },
        { position: "Шлифовщик (занятый на обдирке, точке, резке, шлифовке мет. изд. и инстр. абразивными кругами сух. способ)", name: "Николашин Василий Иванович", rate: 1 },
        { position: "Электроэрозионист", name: "Бугров Александр Сергеевич", rate: 1 },
      ],
    },
    {
      name: "Коммерческий отдел",
      employees: [],
      sub: [
        {
          name: "Коммерческий отдел",
          employees: [
            { position: "Руководитель отдела управления персоналом", name: "Андреев Антон Вячеславович", rate: 1 },
            { position: "Руководитель проектов", name: "Гусева Татьяна Николаевна", rate: 1 },
            { position: "Руководитель проектов", name: "Любарец Дмитрий Заурович", rate: 0.3 },
          ],
        },
        {
          name: "Транспортный участок",
          employees: [
            { position: "Водитель автомобиля", name: "Горбин Александр Владимирович", rate: 1 },
            { position: "Водитель грузового автомобиля", name: "Дохин Сергей Николаевич", rate: 1 },
            { position: "Водитель грузового автомобиля", name: "Комаров Александр Николаевич", rate: 1 },
            { position: "Водитель погрузчика", name: "Бородкин Александр Николаевич", rate: 1 },
            { position: "Водитель погрузчика", name: "Макаров Вадим Анатольевич (вн. совм.)", rate: 0.18 },
          ],
        },
        {
          name: "Участок сбыта",
          employees: [
            { position: "Заведующий складом", name: "Чмихун Анна Александровна", rate: 1 },
            { position: "Инженер по логистике", name: "Лашина Галина Александровна", rate: 1 },
            { position: "Начальник отдела", name: "Савельева Татьяна Владимировна", rate: 1 },
          ],
        },
      ],
    },
    {
      name: "Механический цех",
      employees: [
        { position: "Кладовщик", name: "Кочурова Нелли Валентиновна", rate: 1 },
        { position: "Наладчик станков и манипуляторов с программным управлением", name: "Бажанов Александр Анатольевич (1)", rate: 1 },
        { position: "Наладчик станков и манипуляторов с программным управлением", name: "Бажанов Андрей Александрович (2)", rate: 1 },
        { position: "Наладчик станков и манипуляторов с программным управлением", name: "Бажанов Дмитрий Александрович (3)", rate: 1 },
        { position: "Наладчик холодноштамповочного оборудования", name: "Гришаев Сергей Борисович", rate: 1 },
        { position: "Начальник участка механической обработки", name: "Егорычева Мария Анатольевна", rate: 1 },
        { position: "Начальник цеха", name: "Клименко Ирина Николаевна", rate: 1 },
        { position: "Оператор станков с ПУ", name: "Бажанов Александр Анатольевич (1-вс)", rate: 0.5 },
        { position: "Оператор станков с ПУ", name: "Бажанов Андрей Александрович (2-вс)", rate: 0.5 },
        { position: "Оператор станков с ПУ", name: "Бажанов Дмитрий Александрович (3-вс)", rate: 0.5 },
        { position: "Оператор станков с ПУ", name: "Евстифеев Роман Владимирович", rate: 1 },
        { position: "Оператор станков с ПУ", name: "Капранов Роман Владимирович", rate: 1 },
        { position: "Оператор станков с ПУ", name: "Петренко Вадим Владимирович", rate: 1 },
        { position: "Оператор станков с ПУ", name: "Сухов Алексей Алексеевич", rate: 1 },
        { position: "Слесарь механосборочных работ", name: "Абрамов Олег Анатольевич", rate: 1 },
        { position: "Слесарь механосборочных работ", name: "Аверин Максим Александрович (вн. совм.)", rate: 0.5 },
        { position: "Слесарь механосборочных работ", name: "Видюлин Игорь Вениаминович", rate: 1 },
        { position: "Слесарь механосборочных работ", name: "Волков Михаил Александрович", rate: 1 },
        { position: "Слесарь механосборочных работ", name: "Камнев Эдуард Иванович (вн. совм.)", rate: 0.5 },
        { position: "Слесарь механосборочных работ", name: "Немов Александр Михайлович (вн. совм.)", rate: 0.5 },
        { position: "Слесарь механосборочных работ", name: "Шарапов Сергей Николаевич", rate: 1 },
        { position: "Такелажник", name: "Аверин Максим Александрович", rate: 1 },
        { position: "Такелажник", name: "Ермолаев Владимир Владимирович", rate: 1 },
        { position: "Такелажник", name: "Камнев Эдуард Иванович", rate: 1 },
        { position: "Такелажник", name: "Лавренов Сергей Константинович", rate: 1 },
        { position: "Такелажник", name: "Маркелов Андрей Александрович", rate: 1 },
        { position: "Такелажник", name: "Немов Александр Михайлович", rate: 1 },
        { position: "Такелажник", name: "Сосновцев Александр Михайлович", rate: 1 },
        { position: "Такелажник", name: "Усанов Николай Викторович", rate: 1 },
        { position: "Токарь-револьверщик", name: "Чикучинова Екатерина Александровна", rate: 1 },
        { position: "Штамповщик", name: "Бабухина Надежда Александровна (вн. совм.)", rate: 0.5 },
        { position: "Электросварщик ручной сварки", name: "Амелькин Дмитрий Леонидович", rate: 1 },
        { position: "Электросварщик ручной сварки", name: "Антохин Юрий Дмитриевич", rate: 1 },
        { position: "Электросварщик ручной сварки", name: "Архипов Сергей Владимирович", rate: 1 },
        { position: "Электросварщик ручной сварки", name: "Кулишин Иван Васильевич", rate: 1 },
      ],
    },
    {
      name: "Отдел главного механика",
      employees: [
        { position: "Инженер - электроник", name: "Шитов Александр Владимирович", rate: 1 },
        { position: "Слесарь по ремонту оборудования", name: "Храмцов Валерий Николаевич", rate: 1 },
        { position: "Слесарь-ремонтник", name: "Манушкин Владимир Иванович", rate: 1 },
      ],
    },
    {
      name: "Отдел главного технолога",
      employees: [
        { position: "Ведущий инженер-технолог", name: "Орлов Сергей Владимирович", rate: 1 },
        { position: "Инженер - технолог", name: "Юдаев Андрей Викторович", rate: 1 },
        { position: "Инженер-технолог", name: "Марквордт Владимир Рудольфович", rate: 1 },
        { position: "Оператор ввода базы данных", name: "Ледяева Юлия Владимировна", rate: 1 },
      ],
    },
    {
      name: "Отдел контрольно-пропускного режима",
      employees: [
        { position: "Контролер (ОКПР)", name: "Иванов Михаил Владимирович", rate: 1 },
        { position: "Контролер (ОКПР)", name: "Кудрявцев Сергей Александрович", rate: 1 },
        { position: "Контролер (ОКПР)", name: "Кутилин Валерий Викторович", rate: 1 },
        { position: "Контролер (ОКПР)", name: "Пономарев Виталий Викторович", rate: 1 },
        { position: "Контролер (ОКПР)", name: "Сидоров Сергей Юрьевич", rate: 1 },
        { position: "Контролер (ОКПР)", name: "Сухов Роман Викторович", rate: 1 },
        { position: "Начальник отдела", name: "Лытаев Виталий Геннадьевич", rate: 1 },
        { position: "Старший контролер (ОКПР)", name: "Гуцман Юрий Вячеславович", rate: 1 },
        { position: "Старший контролер (ОКПР)", name: "Ефимов Николай Юрьевич", rate: 1 },
        { position: "Старший контролер (ОКПР)", name: "Чугунов Владислав Владиславович", rate: 1 },
      ],
    },
    {
      name: "Отдел материально-технического снабжения",
      employees: [
        { position: "Заместитель начальника по направлению радиоэлектронной базы", name: "Сережкина Татьяна Олеговна", rate: 1 },
        { position: "Инженер по обеспечению", name: "Шишкин Вячеслав Анатольевич", rate: 1 },
        { position: "Начальник отдела", name: "Соснова Алла Юрьевна", rate: 1 },
        { position: "Такелажник", name: "Гириев Алексей Евгеньевич", rate: 1 },
      ],
    },
    {
      name: "Отдел промышленной безопасности, охраны труда и экологии",
      employees: [
        { position: "Начальник отдела", name: "Семичева Елена Юрьевна", rate: 1 },
      ],
    },
    {
      name: "Отдел технического контроля",
      employees: [
        { position: "Инженер по качеству", name: "Серов Алексей Викторович", rate: 1 },
        { position: "Инженер-лаборант", name: "Бубнова Василина Николаевна", rate: 1 },
        { position: "Контролер деталей и приборов", name: "Саликова Татьяна Сергеевна", rate: 1 },
        { position: "Контролер деталей и приборов", name: "Синякина Светлана Анатольевна", rate: 1 },
        { position: "Контролер радиоэлектронной аппаратуры и приборов", name: "Боброва Нелли Владиславовна", rate: 1 },
        { position: "Контролер станочных и слесарных работ", name: "Локтева Мария Владимировна", rate: 1 },
        { position: "Контрольный мастер", name: "Слабодчикова Оксана Адольфовна", rate: 1 },
      ],
    },
    {
      name: "Отдел управления персоналом",
      employees: [
        { position: "Ведущий менеджер по персоналу", name: "Куликова Елена Васильевна", rate: 1 },
        { position: "Руководитель отдела управления персоналом", name: "Некрасов Алексей Владимирович", rate: 1 },
      ],
    },
    {
      name: "Планово-экономический отдел (ПЭО)",
      employees: [
        { position: "Ведущий инженер-программист 1С", name: "Сафронов Сергей Александрович", rate: 0.5 },
        { position: "Инженер - экономист 1 категории", name: "Иванова Мария Викторовна (декрет)", rate: 1 },
        { position: "Начальник отдела", name: "Казаков Роман Юрьевич", rate: 1 },
        { position: "Экономист", name: "Мозалёва Инна Васильевна", rate: 1 },
      ],
    },
    {
      name: "Производственно-диспетчерский отдел (ПДО)",
      employees: [
        { position: "Ведущий инженер по организации производства", name: "Трифонова Вера Александровна", rate: 1 },
        { position: "Инженер по организации производства", name: "Рычкова Татьяна Сергеевна", rate: 1 },
        { position: "Начальник склада деталей и сборочных единиц (ДСЕ)", name: "Малышева Татьяна Васильевна", rate: 1 },
        { position: "Старший инженер-диспетчер", name: "Денисова Тамара Михайловна", rate: 1 },
        { position: "Такелажник", name: "Гордеев Виталий Владимирович", rate: 1 },
        { position: "Такелажник", name: "Дружинин Геннадий Геннадиевич", rate: 1 },
        { position: "Такелажник", name: "Кошолкин Виталий Николаевич", rate: 1 },
        { position: "Такелажник", name: "Меркулов Вячеслав Анатольевич", rate: 1 },
        { position: "Такелажник", name: "Худяков Александр Александрович", rate: 1 },
      ],
    },
    {
      name: "Сборочный цех",
      employees: [],
      sub: [
        {
          name: "Сборочно-монтажный участок",
          employees: [
            { position: "Дефектовщик", name: "Филиппова Людмила Михайловна", rate: 1 },
            { position: "Комплектовщик изделий и инструмента", name: "Ганифанидова Татьяна Алексеевна", rate: 1 },
            { position: "Комплектовщик изделий и инструмента", name: "Дмитриева Светлана Александровна", rate: 1 },
            { position: "Комплектовщик изделий и инструмента", name: "Кузина Татьяна Викторовна", rate: 1 },
            { position: "Комплектовщик изделий и инструмента", name: "Суслова Александра Геннадьевна (декрет)", rate: 1 },
            { position: "Маркировщик деталей и приборов", name: "Гордиенко Валентина Степановна (вн. совм.)", rate: 0.5 },
            { position: "Монтажник РЭА и приборов", name: "Каменева Ирина Владимировна", rate: 1 },
            { position: "Монтажник РЭА и приборов", name: "Кочеткова Елена Владимировна", rate: 1 },
            { position: "Монтажник РЭА и приборов", name: "Куликов Сергей Петрович", rate: 1 },
            { position: "Монтажник РЭА и приборов", name: "Лопатина Елена Николаевна", rate: 1 },
            { position: "Монтажник РЭА и приборов", name: "Медведев Владимир Валентинович", rate: 1 },
            { position: "Монтажник РЭА и приборов", name: "Филиппова Галина Анатольевна", rate: 1 },
            { position: "Монтажник РЭА и приборов заготовительного участка", name: "Сильянов Андрей Евгеньевич", rate: 1 },
            { position: "Оператор координатного манипулятора", name: "Морозов Александр Павлович", rate: 1 },
            { position: "Оператор технологических установок", name: "Афанасьева Анастасия Владимировна", rate: 1 },
            { position: "Оператор технологических установок", name: "Бабухина Надежда Александровна", rate: 1 },
            { position: "Оператор технологических установок", name: "Кочетков Сергей Иванович", rate: 1 },
            { position: "Оператор технологических установок", name: "Кузина Вера Алексеевна", rate: 1 },
            { position: "Оператор УЗУ", name: "Гордиенко Валентина Степановна", rate: 1 },
            { position: "Слесарь-сборщик РЭА и приборов", name: "Бурдин Сергей Васильевич (вн. совм.)", rate: 0.5 },
            { position: "Слесарь-сборщик РЭА и приборов", name: "Домарев Илья Александрович", rate: 1 },
            { position: "Слесарь-сборщик РЭА и приборов", name: "Карабут Константин Александрович", rate: 1 },
            { position: "Слесарь-сборщик РЭА и приборов", name: "Кирилин Игорь Станиславович", rate: 1 },
            { position: "Слесарь-сборщик РЭА и приборов", name: "Костылев Дмитрий Александрович", rate: 1 },
            { position: "Слесарь-сборщик РЭА и приборов", name: "Крупенина Елена Ивановна", rate: 1 },
            { position: "Слесарь-сборщик РЭА и приборов", name: "Крымский Андрей Геннадьевич", rate: 1 },
            { position: "Слесарь-сборщик РЭА и приборов", name: "Кудашов Александр Владимирович", rate: 1 },
            { position: "Слесарь-сборщик РЭА и приборов", name: "Мазуров Игорь Владиславович", rate: 1 },
            { position: "Слесарь-сборщик РЭА и приборов", name: "Матюхин Алексей Юрьевич", rate: 1 },
            { position: "Слесарь-сборщик РЭА и приборов", name: "Мыглан Артем Николаевич (вн. совм.)", rate: 0.5 },
            { position: "Слесарь-сборщик РЭА и приборов", name: "Павлов Александр Валерьевич", rate: 1 },
            { position: "Слесарь-сборщик РЭА и приборов", name: "Панин Станислав Сергеевич", rate: 1 },
            { position: "Слесарь-сборщик РЭА и приборов", name: "Сафаева Наталья Борисовна", rate: 1 },
            { position: "Слесарь-сборщик РЭА и приборов", name: "Ситников Константин Игоревич", rate: 1 },
            { position: "Слесарь-сборщик РЭА и приборов", name: "Сорокин Геннадий Анатольевич", rate: 1 },
            { position: "Слесарь-сборщик РЭА и приборов", name: "Чикунов Андрей Александрович", rate: 1 },
            { position: "Слесарь-сборщик РЭА и приборов", name: "Шпак Роман Владимирович", rate: 1 },
            { position: "Слесарь-сборщик РЭА и приборов", name: "Ярославцев Олег Викторович (вн. совм.)", rate: 0.5 },
            { position: "Слесарь-сборщик радиоэлектронной аппаратуры и приборов", name: "Рыженьков Сергей Евгеньевич", rate: 1 },
            { position: "Слесарь-сборщик радиоэлектронной аппаратуры и приборов", name: "Семина Ольга Юрьевна", rate: 1 },
            { position: "Слесарь-сборщик радиоэлектронной аппаратуры и приборов", name: "Шелухин Олег Петрович", rate: 1 },
            { position: "Слесарь-сборщик радиоэлектронной аппаратуры, приборов и опытных образцов", name: "Коломиец Олег Леонидович", rate: 1 },
            { position: "Такелажник", name: "Атрашкевич Вадим Романович", rate: 1 },
            { position: "Такелажник", name: "Бурдин Сергей Васильевич", rate: 1 },
            { position: "Такелажник", name: "Бушуев Александр Валерьевич", rate: 1 },
            { position: "Такелажник", name: "Константинов Сергей Витальевич", rate: 1 },
            { position: "Такелажник", name: "Мыглан Артем Николаевич", rate: 1 },
            { position: "Такелажник", name: "Ярославцев Олег Викторович", rate: 1 },
            { position: "Укладчик-упаковщик", name: "Власова Галина Михайловна", rate: 1 },
          ],
        },
        {
          name: "Сборочный цех (аппарат управления)",
          employees: [
            { position: "Инженер-технолог", name: "Карпова Алёна Олеговна", rate: 1 },
            { position: "Мастер", name: "Балашова Ольга Юрьевна", rate: 1 },
            { position: "Начальник монтажных участков", name: "Дудин Илья Владимирович", rate: 1 },
            { position: "Начальник цеха", name: "Белова Наталия Анатольевна", rate: 1 },
            { position: "Оператор технологических установок", name: "Шлыков Андрей Фёдорович", rate: 1 },
            { position: "Старший диспетчер комплектовочного склада", name: "Кондрашова Виктория Андреевна", rate: 1 },
          ],
        },
        {
          name: "Участок регулировки и тестирования оборудования",
          employees: [
            { position: "Регулировщик РЭА и приборов", name: "Шляхин Роман Владиленович", rate: 1 },
          ],
        },
      ],
    },
    {
      name: "Служба главного энергетика",
      employees: [
        { position: "Бригадир сантехников", name: "Лихолетов Александр Михайлович", rate: 1 },
        { position: "Бригадир электромонтеров", name: "Пронин Сергей Владимирович", rate: 1 },
        { position: "Главный энергетик", name: "Неумывакин Юрий Васильевич", rate: 1 },
        { position: "Слесарь-сантехник", name: "Илюхин Алексей Николаевич", rate: 1 },
        { position: "Слесарь-сантехник", name: "Рожков Владимир Александрович", rate: 1 },
        { position: "Слесарь-сантехник", name: "Туркин Николай Григорьевич", rate: 1 },
        { position: "Слесарь-сантехник", name: "Чернов Игорь Владимирович", rate: 1 },
      ],
    },
    {
      name: "Финансовый отдел",
      employees: [
        { position: "Начальник отдела", name: "Веркина Юлия Николаевна", rate: 1 },
      ],
    },
    {
      name: "Цех гальвано-порошковых покрытий",
      employees: [
        { position: "Маляр", name: "Павлухин Игорь Юрьевич", rate: 1 },
        { position: "Маляр", name: "Плетнева Наталья Сергеевна", rate: 1 },
        { position: "Маляр", name: "Полынова Галина Васильевна", rate: 1 },
        { position: "Маляр", name: "Томилин Дмитрий Александрович", rate: 1 },
        { position: "Маляр", name: "Футин Андрей Геннадьевич", rate: 1 },
        { position: "Маляр", name: "Хивинцева Лариса Анатольевна", rate: 1 },
        { position: "Маляр", name: "Черваков Дмитрий Николаевич", rate: 1 },
        { position: "Маляр (совместитель)", name: "Володин Евгений Евгеньевич", rate: 0.5 },
        { position: "Мастер", name: "Муратова Елена Анатольевна", rate: 0.5 },
        { position: "Мойщик-сушильщик металла", name: "Конькова Людмила Владимировна (декрет)", rate: 1 },
        { position: "Мойщик-сушильщик металла", name: "Храмов Юрий Владимирович", rate: 1 },
        { position: "Начальник цеха", name: "Истомин Сергей Сергеевич", rate: 1 },
        { position: "Подсобный рабочий", name: "Гурина Татьяна Викторовна", rate: 1 },
      ],
    },
    {
      name: "Юридический отдел",
      employees: [
        { position: "Руководитель отдела", name: "Красноперов Сергей Борисович", rate: 1 },
      ],
    },
    {
      name: "Удалено из структуры",
      employees: [],
      sub: [
        {
          name: "Административно-хозяйственная группа",
          employees: [
            { position: "Плотник", name: "Макаров Вадим Анатольевич", rate: 1 },
            { position: "Уборщик инструментального цеха", name: "Чикучинова Екатерина Александровна (вн. совм.)", rate: 0.25 },
            { position: "Уборщик помещений административного корпуса", name: "Мишина Наталия Алексеевна", rate: 1 },
            { position: "Уборщик помещений административного корпуса", name: "Рощина Ольга Евгеньевна", rate: 1 },
            { position: "Уборщик производственных и служебных помещений", name: "Рощина Ольга Евгеньевна (вн. совм.)", rate: 0.5 },
            { position: "Уборщик производственных и служебных помещений сборочного цеха", name: "Иванова Ирина Валентиновна", rate: 1 },
            { position: "Уборщик производственных помещений", name: "Астахова Елена Владимировна", rate: 0.5 },
          ],
        },
        {
          name: "Бюро информационных технологий",
          employees: [
            { position: "Начальник бюро", name: "Жогин Борис Юрьевич", rate: 1 },
          ],
        },
        {
          name: "Бюро перспективных разработок",
          employees: [
            { position: "Инженер-схемотехник", name: "Родимов Виктор Анатольевич", rate: 1 },
          ],
        },
        {
          name: "Бюро сервисного обслуживания",
          employees: [
            { position: "Инженер по сервисному обслуживанию", name: "Лавров Сергей Александрович", rate: 1 },
          ],
        },
        {
          name: "Бюро технической документации",
          employees: [
            { position: "Инженер-технолог 2 кат.", name: "Ушакова Жанна Викторовна", rate: 1 },
          ],
        },
        {
          name: "Группа обеспечения разработок и серийного сопровождения",
          employees: [
            { position: "Инженер по сертификации и метрологии", name: "Усыскин Лев Лазаревич", rate: 1 },
          ],
        },
        {
          name: "Группа планирования и бюджетирования",
          employees: [
            { position: "Инженер - экономист по планированию", name: "Позднякова Надежда Петровна", rate: 1 },
          ],
        },
        {
          name: "Группа разработки устройств ИК",
          employees: [
            { position: "Инженер", name: "Дерюгина Людмила Николаевна", rate: 1 },
          ],
        },
        {
          name: "Конструкторское бюро",
          employees: [
            { position: "Ведущий инженер-конструктор 1 категории", name: "Ошкин Евгений Валерьевич", rate: 1 },
            { position: "Ведущий инженер-конструктор 2 категории", name: "Митраков Михаил Владимирович", rate: 1 },
            { position: "Ведущий инженер-конструктор 3 категории", name: "Николаев Александр Юрьевич", rate: 1 },
            { position: "Ведущий инженер-конструктор по разработке сопутствующей документации", name: "Исаева Наталья Матвеевна", rate: 1 },
          ],
        },
        {
          name: "Сектор технологической подготовки производства",
          employees: [
            { position: "Ведущий инженер по внедрению новых технологий", name: "Волтухов Дмитрий Владимирович", rate: 1 },
            { position: "Инженер-технолог по покраске и гальванике", name: "Романова Инна Юрьевна (ОУР до 3-х л)", rate: 1 },
          ],
        },
        {
          name: "Схемотехническое бюро",
          employees: [
            { position: "Инженер-конструктор 1 кат.", name: "Евстифеева Ирина Ивановна", rate: 1 },
          ],
        },
        {
          name: "Участок литья пластмасс",
          employees: [
            { position: "Литейщик пластмасс (Совместитель)", name: "Дубова Ирина Алексеевна", rate: 0.5 },
          ],
        },
      ],
    },
  ],
};

/** Сгенерировать плоский массив узлов из seed-структуры */
export function buildSeedNodes(): OrgNode[] {
  const nodes: OrgNode[] = [];
  const rootId = makeId("company");
  nodes.push({
    id: rootId,
    type: "company",
    name: SEED.company,
    parentId: null,
    collapsed: false,
  });

  const walkDepartment = (
    dept: SeedDepartment,
    parentId: string,
    deptPrefix: string,
  ) => {
    const deptId = makeId("dept");
    // Ищем описание отдела (положение об отделе)
    const charter = getDeptCharter(dept.name);
    nodes.push({
      id: deptId,
      type: "department",
      name: dept.name,
      parentId,
      collapsed: false,
      shortDescription: charter?.shortDescription,
      fullCharter: charter?.fullCharter,
    });

    // Группируем сотрудников по должности — каждая должность = position-узел
    const positionsMap = new Map<string, SeedEmployee[]>();
    for (const emp of dept.employees) {
      const key = emp.position;
      if (!positionsMap.has(key)) positionsMap.set(key, []);
      positionsMap.get(key)!.push(emp);
    }

    for (const [positionName, employees] of positionsMap) {
      const positionId = makeId("pos");
      const salary = guessSalaryByPosition(positionName, dept.name);
      // Плановая ставка = сумма ставок всех сотрудников на этой должности
      const plannedRate = employees.reduce((sum, e) => sum + e.rate, 0);
      // Ищем должностную инструкцию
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
        const cleanFullName = cleanName(emp.name);
        const status = guessStatus(emp.name, emp.position);
        const employeeId = makeId("emp");
        nodes.push({
          id: employeeId,
          type: "employee",
          name: cleanFullName,
          parentId: positionId,
          rate: emp.rate,
          status,
        });
      }
    }
    if (dept.sub) {
      for (const sub of dept.sub) {
        walkDepartment(sub, deptId, deptPrefix);
      }
    }
  };

  for (const dept of SEED.departments) {
    walkDepartment(dept, rootId, "");
  }

  return nodes;
}

/** Несколько готовых взаимодействий для демонстрации */
export function buildSeedInteractions(
  nodes: OrgNode[],
): { fromId: string; toId: string; kind: "functional" | "coordination" | "information"; note: string }[] {
  const findByName = (name: string) =>
    nodes.find((n) => n.name.includes(name));
  // Ищем position-узел по названию должности
  const findByPosition = (pos: string) =>
    nodes.find((n) => n.type === "position" && n.name.includes(pos));
  // Ищем сотрудника по имени (теперь под position)
  const findEmpByName = (name: string) =>
    nodes.find((n) => n.type === "employee" && n.name.includes(name));

  const mainAccountant = findEmpByName("Данилова"); // ведущий бухгалтер по з/п
  const cfo = findEmpByName("Боярский"); // генеральный директор
  const hrHead = findEmpByName("Некрасов"); // руководитель отдела управления персоналом
  const labSafetyNode = nodes.find(
    (n) =>
      n.type === "department" &&
      n.name.includes("промышленной безопасности"),
  );
  const qmsRep = findEmpByName("Поздеев"); // представитель руководства по качеству
  const itBureau = nodes.find(
    (n) => n.type === "department" && n.name.includes("информационных технологий"),
  );
  const financeHead = findEmpByName("Веркина");
  const peoHead = findEmpByName("Казаков");

  const interactions: {
    fromId: string;
    toId: string;
    kind: "functional" | "coordination" | "information";
    note: string;
  }[] = [];

  if (mainAccountant && cfo) {
    interactions.push({
      fromId: mainAccountant.id,
      toId: cfo.id,
      kind: "functional",
      note: "Главный бухгалтер функционально подчиняется гендиректору, но взаимодействует со всеми подразделениями по вопросам учёта.",
    });
  }
  if (hrHead && labSafetyNode) {
    interactions.push({
      fromId: hrHead.id,
      toId: labSafetyNode.id,
      kind: "coordination",
      note: "Согласование приёма/увольнения работников вредных производств.",
    });
  }
  if (qmsRep && itBureau) {
    interactions.push({
      fromId: qmsRep.id,
      toId: itBureau?.id ?? "",
      kind: "information",
      note: "Информирование о состоянии СМК, передача данных во все отделы.",
    });
  }
  if (financeHead && peoHead) {
    interactions.push({
      fromId: financeHead.id,
      toId: peoHead?.id ?? "",
      kind: "cooperation" as "coordination",
      note: "Совместная работа по бюджету: ФОТ + план/факт.",
    });
  }
  return interactions.filter((i) => i.toId);
}
