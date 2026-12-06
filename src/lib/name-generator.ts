/**
 * name-generator.ts — генерация вымышленных ФИО (порт Python-скрипта).
 * 
 * Используется при загрузке реального ШР через меню «Файл → Загрузить»
 * с галкой «Анонимизировать».
 */

export interface NameMappingPair {
  real: string;
  fictional: string;
}

// Пулы фамилий (мужские → женские добавляем суффикс -а)
const MALE_SURNAMES = [
  "Абрамов","Александров","Андреев","Антонов","Артемьев","Баранов","Беляев",
  "Богданов","Борисов","Васильев","Виноградов","Власов","Воронов","Гаврилов",
  "Гончаров","Гордеев","Григорьев","Дмитриев","Егоров","Ефимов","Жуков","Зайцев",
  "Захаров","Иванов","Игнатьев","Ильин","Казаков","Карпов","Киров","Климов",
  "Ковалёв","Комаров","Котов","Кузьмин","Лазарев","Лебедев","Максимов","Марков",
  "Мартынов","Матвеев","Миронов","Михайлов","Морозов","Назаров","Никитин","Новиков",
  "Орлов","Павлов","Петров","Поляков","Попов","Романов","Рудаков","Савельев",
  "Самойлов","Светлов","Семёнов","Сергеев","Сидоров","Смирнов","Соколов","Соловьёв",
  "Сорокин","Степанов","Тарасов","Тимофеев","Титов","Трофимов","Фёдоров","Филиппов",
  "Фомин","Фролов","Харитонов","Хохлов","Цветков","Чернов","Шилов","Юрьев","Яковлев",
];

const MALE_NAMES = [
  "Александр","Алексей","Андрей","Антон","Артём","Борис","Вадим","Валентин",
  "Валерий","Василий","Виктор","Виталий","Владимир","Вячеслав","Геннадий",
  "Григорий","Дмитрий","Евгений","Егор","Иван","Игорь","Илья","Кирилл",
  "Константин","Леонид","Максим","Михаил","Николай","Олег","Павел","Роман",
  "Сергей","Станислав","Степан","Тимофей","Фёдор","Эдуард","Юрий",
];

const FEMALE_NAMES = [
  "Александра","Алёна","Алина","Анастасия","Анна","Валентина","Вера","Виктория",
  "Галина","Дарья","Евгения","Екатерина","Елена","Елизавета","Ирина","Карина",
  "Ксения","Лариса","Лидия","Любовь","Людмила","Маргарита","Марина","Мария",
  "Надежда","Наталья","Нина","Оксана","Ольга","Полина","Светлана","Софья",
  "Тамара","Татьяна","Ульяна","Юлия",
];

// Отчества: мужские (от мужских имен) и женские
function makePatronymics(names: string[]): { male: string[]; female: string[] } {
  const male: string[] = [];
  const female: string[] = [];
  for (const name of names) {
    if (name.endsWith("й")) {
      male.push(name.slice(0, -1) + "евич");
      female.push(name.slice(0, -1) + "евна");
    } else if (name.endsWith("а")) {
      male.push(name.slice(0, -1) + "ич");
      female.push(name.slice(0, -1) + "ична");
    } else if (name === "Борис") { male.push("Борисович"); female.push("Борисовна");
    } else if (name === "Олег") { male.push("Олегович"); female.push("Олеговна");
    } else if (name === "Игорь") { male.push("Игоревич"); female.push("Игоревна");
    } else if (name === "Павел") { male.push("Павлович"); female.push("Павловна");
    } else if (name === "Пётр") { male.push("Петрович"); female.push("Петровна");
    } else if (name === "Фёдор") { male.push("Фёдорович"); female.push("Фёдоровна");
    } else if (name === "Егор") { male.push("Егорович"); female.push("Егоровна");
    } else if (name === "Артём") { male.push("Артёмович"); female.push("Артёмовна");
    } else {
      male.push(name + "ович");
      female.push(name + "овна");
    }
  }
  return { male, female };
}

const PATRONYMICS = makePatronymics(MALE_NAMES);

/** Определить пол по ФИО */
export function detectGender(fullName: string): "male" | "female" {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length < 2) return "male";
  const patronymic = parts[parts.length - 1];
  if (patronymic.endsWith("вна") || patronymic.endsWith("чна")) return "female";
  if (patronymic.endsWith("ич")) return "male";
  // По фамилии
  const surname = parts[0];
  if (surname.endsWith("ова") || surname.endsWith("ева") || surname.endsWith("ина")) return "female";
  return "male";
}

/** Детерминированный генератор вымышленных ФИО */
export function generateFictionalNames(
  realNames: string[]
): NameMappingPair[] {
  const maleNames = realNames.filter((n) => detectGender(n) === "male");
  const femaleNames = realNames.filter((n) => detectGender(n) === "female");

  // Перемешиваем пулы (детерминированно)
  const shuffle = <T>(arr: T[]): T[] => {
    const seed = 42;
    const result = [...arr];
    for (let i = result.length - 1; i > 0; i--) {
      const j = (seed * (i + 1) + 7) % (i + 1);
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };

  const maleSurnames = shuffle(MALE_SURNAMES);
  const maleFirst = shuffle(MALE_NAMES);
  const malePatr = shuffle(PATRONYMICS.male);
  const femaleFirst = shuffle(FEMALE_NAMES);
  const femalePatr = shuffle(PATRONYMICS.female);

  const realSet = new Set(realNames);
  const usedFictional = new Set<string>();
  const mapping: NameMappingPair[] = [];

  let mi = 0, fi = 0;

  for (const real of realNames) {
    const gender = detectGender(real);
    let fictional: string;

    if (gender === "male") {
      do {
        const s = maleSurnames[mi % maleSurnames.length];
        const n = maleFirst[(mi * 7) % maleFirst.length];
        const p = malePatr[(mi * 13) % malePatr.length];
        fictional = `${s} ${n} ${p}`;
        mi++;
      } while (usedFictional.has(fictional) || realSet.has(fictional));
    } else {
      do {
        const s = maleSurnames[fi % maleSurnames.length] + "а";
        const n = femaleFirst[(fi * 7) % femaleFirst.length];
        const p = femalePatr[(fi * 13) % femalePatr.length];
        fictional = `${s} ${n} ${p}`;
        fi++;
      } while (usedFictional.has(fictional) || realSet.has(fictional));
    }

    usedFictional.add(fictional);
    mapping.push({ real, fictional });
  }

  return mapping;
}

/** Применить маппинг к массиву узлов — заменить реальные ФИО на вымышленные */
export function anonymizeNodes(
  nodes: any[],
  mapping: NameMappingPair[]
): any[] {
  const map = new Map(mapping.map((m) => [m.real, m.fictional]));
  return nodes.map((node) => {
    if (node.type === "employee" && node.name && map.has(node.name)) {
      return { ...node, name: map.get(node.name) };
    }
    return node;
  });
}
