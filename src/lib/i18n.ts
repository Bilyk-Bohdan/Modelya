import { useCallback } from "react";
import type { ValidationDiagnostic } from "@/core";
import { useUiStore, type Locale } from "@/store/uiStore";

export type { Locale };

const UK_TRANSLATIONS: Record<string, string> = {
  "#Clé étrangère": "#Зовнішній ключ",
  "Accueil & modèles": "Головна та шаблони",
  "Accueil et modèles": "Головна та шаблони",
  "Action annulée": "Дію скасовано",
  "Action rétablie": "Дію повторено",
  Activer: "Увімкнути",
  "Afficher ou masquer l'inspecteur": "Показати або приховати інспектор",
  "Ajouter l'attribut": "Додати атрибут",
  "Ajouter un attribut": "Додати атрибут",
  "Ajouter un connecteur logique inter-associations (XOR, OR, AND, EXCL, ⇒)":
    "Додати логічний конектор між асоціаціями (XOR, OR, AND, EXCL, ⇒)",
  "Ajouter une zone visuelle pour regrouper des entités":
    "Додати візуальну зону для групування сутностей",
  "Ajoutez des entités dans le MCD pour générer automatiquement le schéma relationnel en temps réel.":
    "Додайте сутності в MCD, щоб автоматично згенерувати реляційну схему в реальному часі.",
  "Ajoutez votre première entité via la barre d'outils en haut à gauche, ou faites clic droit sur le canvas.":
    "Додайте першу сутність через панель інструментів угорі ліворуч або натисніть правою кнопкою на полотні.",
  "Aller au MCD": "Перейти до MCD",
  Annuler: "Скасувати",
  "Annuler (⌘Z / Ctrl+Z)": "Скасувати (⌘Z / Ctrl+Z)",
  "Apparence de l'interface": "Оформлення інтерфейсу",
  "Appliquer (⌘↵ / Ctrl+Entrée)": "Застосувати (⌘↵ / Ctrl+Enter)",
  "Appliquer au modèle": "Застосувати до моделі",
  Assocs: "Асоц.",
  Attribut: "Атрибут",
  Attributs: "Атрибути",
  "Attributs portés": "Атрибути асоціації",
  "Au moins une association active": "Щонайменше одна активна асоціація",
  "Au plus une association active": "Щонайбільше одна активна асоціація",
  "Aucun attribut": "Немає атрибутів",
  "Aucun problème détecté sur le modèle conceptuel.":
    "У концептуальній моделі помилок не виявлено.",
  "Aucun élément correspondant dans le MCD.":
    "У MCD не знайдено відповідних елементів.",
  "Aucune table dérivée": "Немає згенерованих таблиць",
  "Aucune table pour l'instant — créez des entités dans le MCD ou":
    "Таблиць ще немає — створіть сутності в MCD або",
  "Auto-incrément": "Автоінкремент",
  "Autosave actif": "Автозбереження активне",
  "Charger un projet existant (JSON lisible et Git-friendly)":
    "Відкрити наявний проєкт (читабельний JSON для Git)",
  "Choisir la cardinalité": "Вибрати кардинальність",
  "Choisir un connecteur logique": "Вибрати логічний конектор",
  "Cible SQL active au démarrage": "Активний діалект SQL при запуску",
  Clair: "Світла",
  "Cliquez pour modifier la cardinalité": "Натисніть, щоб змінити кардинальність",
  "Cliquez sur « Vérifier maintenant » pour consulter GitHub Releases.":
    "Натисніть «Перевірити зараз», щоб перевірити GitHub Releases.",
  "Clé primaire": "Первинний ключ",
  "Clés étrangères :": "Зовнішні ключі:",
  "Commencez votre schéma Merise": "Почніть свою схему Merise",
  Commentaire: "Коментар",
  "Commentaire de l'entité": "Коментар сутності",
  "Connecteur logique (XOR…)": "Логічний конектор (XOR…)",
  "Connecteurs logiques": "Логічні конектори",
  "Contrainte logique": "Логічне обмеження",
  "Convention de nommage des clés étrangères":
    "Правило іменування зовнішніх ключів",
  Copier: "Копіювати",
  "Copier le texte": "Копіювати текст",
  Copié: "Скопійовано",
  "Copié !": "Скопійовано!",
  "Couleur d'en-tête": "Колір заголовка",
  "Créer ici": "Створити тут",
  "Créer une association avec…": "Створити асоціацію з…",
  "Créer une première entité": "Створити першу сутність",
  "Description SQL optionnelle…": "Необов'язковий SQL-опис…",
  "Dialecte SQL par défaut": "Діалект SQL за замовчуванням",
  "Dialecte actif": "Активний діалект",
  "Document PDF (.pdf)": "Документ PDF (.pdf)",
  "Double-cliquez sur un nom pour le renommer inline, faites clic droit pour le menu contextuel, ou pressez ⌘D pour dupliquer.":
    "Двічі клацніть на назву для швидкого перейменування, правий клік — контекстне меню, або ⌘D для дублювання.",
  Droits: "Прямі",
  Dupliquer: "Дублювати",
  "Démarrer un MCD vierge au format ouvert .modelya":
    "Почати порожній MCD у відкритому форматі .modelya",
  "ET simultané": "Одночасне І (AND)",
  Enregistrer: "Зберегти",
  "Enregistrer .modelya (⌘S / Ctrl+S)": "Зберегти .modelya (⌘S / Ctrl+S)",
  "Enregistrer le projet": "Зберегти проєкт",
  "Enregistrer sous .modelya": "Зберегти як .modelya",
  Entité: "Сутність",
  Entités: "Сутності",
  "Erreur lors de l'export PDF.": "Помилка під час експорту PDF.",
  "Erreur lors de l'export PNG.": "Помилка під час експорту PNG.",
  "Erreur lors de l'export SQL.": "Помилка під час експорту SQL.",
  "Erreur lors de l'export SVG.": "Помилка під час експорту SVG.",
  "Erreur lors de l'ouverture du fichier .modelya.":
    "Помилка відкриття файлу .modelya.",
  "Exactement une association active": "Рівно одна активна асоціація",
  "Exclusion mutuelle": "Взаємне виключення",
  Exemple: "Приклад",
  "Export PDF terminé.": "Експорт PDF завершено.",
  "Export PNG (2x) terminé.": "Експорт PNG (2x) завершено.",
  "Export SVG terminé.": "Експорт SVG завершено.",
  "Export pour JMerise (.sql)": "Експорт для JMerise (.sql)",
  "Import MySQL JMerise": "Імпорт MySQL у JMerise",
  "Export JMerise prêt : dans JMerise, ouvrez Modélisation → MCD à partir d'un script MySQL.":
    "Файл для JMerise готовий: у JMerise відкрийте Modélisation → MCD із MySQL-скрипта.",
  "Erreur lors de l'export pour JMerise.": "Помилка під час експорту для JMerise.",
  Exporter: "Експорт",
  "Exporter .sql": "Експорт .sql",
  Fermer: "Закрити",
  "Fermer la recherche": "Закрити пошук",
  "Fermer les paramètres": "Закрити налаштування",
  "Fichier .modelya enregistré.": "Файл .modelya збережено.",
  "Format ouvert JSON": "Відкритий формат JSON",
  "Français par défaut": "Французька за замовчуванням",
  Héritage: "Успадкування",
  "Héritage :": "Успадкування:",
  Héritages: "Успадкування",
  "Identifiant relatif": "Відносний ідентифікатор",
  "Identifiants snake_case": "Ідентифікатори snake_case",
  "Image haute résolution (.png)": "Зображення високої якості (.png)",
  "Image vectorielle (.svg)": "Векторне зображення (.svg)",
  "Impossible d'enregistrer le fichier .modelya.":
    "Не вдалося зберегти файл .modelya.",
  "Inclusion (Implication)": "Включення (імплікація)",
  Index: "Індекси",
  "Index FK auto": "Автоіндекси FK",
  "Indexer automatiquement les FK": "Автоматично індексувати FK",
  Inspecteur: "Інспектор",
  "Inspecteur MLD": "Інспектор MLD",
  "L'association source implique la cible":
    "Вихідна асоціація вимагає цільову",
  Langue: "Мова",
  "Langue de l'interface": "Мова інтерфейсу",
  "Liaisons en traits parfaitement droits": "Прямі лінії зв'язків",
  "Liaisons orthogonales à angles arrondis":
    "Ортогональні лінії із закругленими кутами",
  "Liaisons sur le MCD et le MLD": "Лінії зв'язків у MCD та MLD",
  Logiques: "Логічні",
  "MCD valide": "MCD коректний",
  "MCD vide": "Порожній MCD",
  "MLD en notation relationnelle textuelle": "MLD у текстовій реляційній нотації",
  "MLD — Modèle Logique de Données": "MLD — Логічна модель даних",
  Max: "Макс",
  "Maximiser l'espace de travail": "Розгорнути робочу область",
  Min: "Мін",
  "Mises à jour": "Оновлення",
  "Mises à jour de Modelya": "Оновлення Modelya",
  Mixte: "Змішаний",
  "Mode Relier : cliquez sur la 1ʳᵉ entité puis sur la 2ᵉ":
    "Режим зв'язування: натисніть 1-шу сутність, потім 2-гу",
  "Mode d'affichage MLD": "Режим відображення MLD",
  "Mode plein écran": "Повноекранний режим",
  "Modelya est à jour !": "Modelya оновлено до останньої версії!",
  "Modelya est à jour.": "Modelya актуальна.",
  "Modifications non enregistrées": "Незбережені зміни",
  "Modèles d'exemple prêts à l'emploi": "Готові шаблони прикладів",
  "Nom de l'attribut (ex. email)": "Назва атрибута (напр. email)",
  "Nom de l'entité": "Назва сутності",
  "Nom de la zone": "Назва зони",
  "Nom du nouvel attribut": "Назва нового атрибута",
  "Nom du projet": "Назва проєкту",
  "Nommage des clés étrangères MLD": "Іменування зовнішніх ключів MLD",
  "Non nul": "Не порожній",
  "Nouveau schéma (⌘N / Ctrl+N)": "Нова схема (⌘N / Ctrl+N)",
  "Nouveau schéma vide": "Нова порожня схема",
  "Nouvel attribut": "Новий атрибут",
  "Nouvel onglet": "Нова вкладка",
  "ON DELETE par défaut": "ON DELETE за замовчуванням",
  "ON UPDATE par défaut": "ON UPDATE за замовчуванням",
  "OU exclusif": "Виключне АБО (XOR)",
  "OU inclusif (Totalité)": "Включне АБО (OR)",
  "Options MLD": "Параметри MLD",
  "Options d'export": "Параметри експорту",
  "Options de dérivation": "Параметри перетворення",
  "Opérateur logique": "Логічний оператор",
  "Organiser automatiquement les tables MLD par dépendances":
    "Автоматично впорядкувати таблиці MLD за залежностями",
  Orthogonaux: "Ортогональні",
  "Outils MCD": "Інструменти MCD",
  "Outils MLD": "Інструменти MLD",
  "Ouvert :": "Відкрито:",
  Ouvrir: "Відкрити",
  "Ouvrir .modelya (⌘O / Ctrl+O)": "Відкрити .modelya (⌘O / Ctrl+O)",
  "Ouvrir un fichier .modelya": "Відкрити файл .modelya",
  Paramètres: "Налаштування",
  "Paramètres (⌘, / Ctrl+,)": "Налаштування (⌘, / Ctrl+,)",
  Projet: "Проєкт",
  "Projet enregistré.": "Проєкт збережено.",
  "Projets ouverts": "Відкриті проєкти",
  Quitter: "Вийти",
  "Quotes strictes": "Лапки для ідентифікаторів",
  Recentrer: "Центрувати",
  "Recentrer automatiquement": "Автоматично центрувати",
  "Recentrer automatiquement entre les entités":
    "Автоматично центрувати між сутностями",
  "Recherche rapide (⌘K / Ctrl+K)": "Швидкий пошук (⌘K / Ctrl+K)",
  Rechercher: "Пошук",
  "Rechercher une entité, un attribut, une association…":
    "Пошук сутності, атрибута, асоціації…",
  Relier: "Зв'язати",
  "Relier deux entités en 2 clics (raccourci L)":
    "Зв'язати дві сутності за 2 кліки (клавіша L)",
  "Relier entité": "Додати сутність",
  "Reprendre l'espace de travail": "Повернутися до робочої області",
  "Réaligner les tables MLD sur les positions du MCD":
    "Скинути позиції таблиць MLD до MCD",
  Réinitialiser: "Скинути",
  "Réorganiser intelligemment le schéma par connexions":
    "Розумно впорядкувати схему за зв'язками",
  Rétablir: "Повторити",
  "Rétablir (⌘⇧Z / Ctrl+Y)": "Повторити (⌘⇧Z / Ctrl+Y)",
  "Sans limite d'entités": "Без ліміту сутностей",
  Schéma: "Схема",
  "Schéma complet net": "Чітка повна діаграма",
  "Schéma relationnel (MLD textuel)": "Реляційна схема (текстовий MLD)",
  "Script SQL (.sql)": "SQL-скрипт (.sql)",
  Sombre: "Темна",
  "Stratégie d'héritage": "Стратегія успадкування",
  "Stratégie d'héritage MLD": "Стратегія успадкування MLD",
  "Style des traits": "Стиль ліній",
  "Style des traits MLD": "Стиль ліній MLD",
  "Style des traits par défaut": "Стиль ліній за замовчуванням",
  Supprimer: "Видалити",
  "Supprimer l'entité": "Видалити сутність",
  "Synchronisé (MCD + MLD + SQL)": "Синхронізовано (MCD + MLD + SQL)",
  Système: "Системна",
  "Table par classe (Joined)": "Таблиця на клас (Joined)",
  "Table par classe concrète": "Таблиця на конкретний клас",
  "Table unique (Single Table)": "Єдина таблиця (Single Table)",
  "Tables MLD": "Таблиці MLD",
  Texte: "Текст",
  Thème: "Тема",
  "Thème de l'interface": "Тема інтерфейсу",
  "Tous les installateurs": "Усі інсталятори",
  "Toutes actives ensemble (tout ou rien)": "Усі активні разом (усе або нічого)",
  "Téléchargement direct A4": "Пряме завантаження A4",
  Télécharger: "Завантажити",
  "Utile pour les associations N-N ou n-aires (ex. quantité, date).":
    "Корисно для асоціацій N-N або n-арних (напр. кількість, дата).",
  "Valeur par défaut": "Значення за замовчуванням",
  "Valeur par défaut (optionnel)…": "Значення за замовчуванням (необов'язково)…",
  "Validation Merise": "Перевірка Merise",
  "Version installée": "Встановлена версія",
  "Version installée :": "Встановлена версія:",
  Vide: "Порожній",
  "Voir SQL": "Дивитись SQL",
  "Voir sur GitHub": "Відкрити на GitHub",
  "Vue :": "Вигляд:",
  "Vues du schéma": "Режими схеми",
  "Vérification des nouvelles versions sur GitHub…":
    "Перевірка нових версій на GitHub…",
  "Vérification…": "Перевірка…",
  "Vérifier automatiquement les mises à jour au lancement":
    "Автоматично перевіряти оновлення при запуску",
  "Vérifier maintenant": "Перевірити зараз",
  Zone: "Зона",
  "Zone visuelle": "Візуальна зона",
  Zones: "Зони",
  avert: "попер.",
  erreur: "помилка",
  erreurs: "помилок",
  "entité_id": "сутність_id",
  "id_entité": "id_сутності",
  "rôle / entité_id": "роль / сутність_id",
  "Écran d'accueil": "Головний екран",
  "Écran d'accueil & modèles": "Головна та шаблони",
  "Écran d'accueil Modelya": "Головний екран Modelya",
  "Écrire / Modifier": "Написати / Редагувати",
  "Écrivez une table par ligne : nom (cle_primaire, attribut, #cle_etrangere). Utilisez * pour forcer une PK composée, : TYPE pour typer, et ⌘↵ pour appliquer.":
    "Пишіть по одній таблиці в рядок: назва (первинний_ключ, атрибут, #зовнішній_ключ). Використовуйте * для складеного PK, : TYPE для типу та ⌘↵ для застосування.",
  "Éditer MCD": "Редагувати MCD",
  "Éditeur MLD textuel": "Текстовий редактор MLD",
  "Éditeur Merise open-source — MCD, MLD synchronisé en temps réel et export SQL multi-dialectes.":
    "Редактор Merise з відкритим кодом — MCD, синхронізований MLD у реальному часі та експорт SQL.",
  "écrivez directement votre MLD en texte": "напишіть ваш MLD текстом",
};

function translateDynamicToUk(fr: string): string | null {
  let m = fr.match(/^Script SQL \((.+)\) exporté\.$/);
  if (m) return `SQL-скрипт (${m[1]}) експортовано.`;

  m = fr.match(/^Modifier la cardinalité (.+)$/);
  if (m) return `Змінити кардинальність ${m[1]}`;

  m = fr.match(/^Cliquez sur la 2ᵉ entité à relier à « (.*) »$/);
  if (m) return `Натисніть 2-гу сутність, щоб зв'язати з «${m[1]}»`;

  m = fr.match(/^Mettre à jour \(v(.+)\)$/);
  if (m) return `Оновити (v${m[1]})`;

  m = fr.match(/^Mise à jour disponible : v(.+)$/);
  if (m) return `Доступне оновлення: v${m[1]}`;

  m = fr.match(/^Nouvelle version disponible : v(.+)$/);
  if (m) return `Доступна нова версія: v${m[1]}`;

  m = fr.match(/^Nouvelle version v(.+) disponible$/);
  if (m) return `Доступна нова версія v${m[1]}`;

  m = fr.match(
    /^Vous utilisez déjà la dernière version publiée \(v(.+)\)\.$/,
  );
  if (m) return `Ви вже користуєтесь останньою версією (v${m[1]}).`;

  return null;
}

export function useT() {
  const locale = useUiStore((s) => s.locale);
  const tr = useCallback(
    (fr: string, en: string, uk?: string): string => {
      if (locale === "en") return en;
      if (locale === "uk") {
        if (uk !== undefined) return uk;
        return UK_TRANSLATIONS[fr] ?? translateDynamicToUk(fr) ?? en;
      }
      return fr;
    },
    [locale],
  );
  return { locale, tr };
}

/**
 * Translates Merise validation diagnostic messages when English or Ukrainian locale is active.
 * In French, returns the original diagnostic message untouched.
 */
export function translateDiagnostic(
  diag: ValidationDiagnostic,
  locale: Locale,
): string {
  if (locale === "fr") return diag.message;

  if (locale === "uk") {
    switch (diag.code) {
      case "INHERITANCE_UNKNOWN_PARENT":
        return "Успадкування посилається на невідому батьківську сутність.";
      case "INHERITANCE_NO_CHILDREN":
        return "Зв'язок успадкування не має дочірніх сутностей.";
      case "INHERITANCE_SELF":
        return "Сутність не може успадковувати саму себе.";
      case "INHERITANCE_UNKNOWN_CHILD":
        return "Успадкування посилається на невідому дочірню сутність.";
      case "INHERITANCE_CYCLE":
        return "Виявлено цикл успадкування в ієрархії сутностей.";
      case "EMPTY_ENTITY_NAME":
        return "Сутність повинна мати назву.";
      case "DUPLICATE_ENTITY_NAME":
        return diag.message.replace(
          "Nom d'entité en doublon :",
          "Дубльована назва сутності:",
        );
      case "ENTITY_MISSING_PK":
        return diag.message
          .replace("L'entité «", "Сутність «")
          .replace(
            "» ne possède aucun identifiant (clé primaire).",
            "» не має первинного ключа.",
          );
      case "EMPTY_ATTRIBUTE_NAME":
        return "В атрибута відсутня назва.";
      case "DUPLICATE_ATTRIBUTE_NAME":
        return diag.message
          .replace("Attribut en doublon «", "Дубльований атрибут «")
          .replace("» dans l'entité «", "» у сутності «")
          .replace("» dans l'association «", "» в асоціації «");
      case "EMPTY_ASSOCIATION_NAME":
        return "Асоціація повинна мати назву.";
      case "DUPLICATE_ASSOCIATION_NAME":
        return diag.message.replace(
          "Nom d'association en doublon :",
          "Дубльована назва асоціації:",
        );
      case "ASSOCIATION_TOO_FEW_LINKS":
        return diag.message
          .replace("L'association «", "Асоціація «")
          .replace(
            "» doit relier au moins 2 pattes d'entité.",
            "» повинна з'єднувати щонайменше 2 сутності.",
          );
      case "ASSOCIATION_UNKNOWN_ENTITY":
        return "Асоціація посилається на невідому сутність.";
      case "INVALID_CARDINALITY":
        return diag.message
          .replace("Cardinalité invalide", "Некоректна кардинальність")
          .replace("sur l'association «", "в асоціації «");
      case "RELATIVE_ID_NON_BINARY":
        return "Відносний ідентифікатор потребує бінарної асоціації.";
      case "RELATIVE_ID_INVALID_CARDINALITY":
        return "Відносний ідентифікатор повинен мати максимальну кардинальність 1 (напр. 1,1).";
      case "ASSOCIATION_PROPERTIES_ON_FUNCTIONAL":
        return "Функціональна асоціація (1-N / 1-1) містить атрибути: вони будуть перенесені в таблицю із зовнішнім ключем.";
      case "RELATIVE_ID_CYCLE":
        return "Виявлено цикл відносних ідентифікаторів.";
      case "CONSTRAINT_TOO_FEW_ASSOCIATIONS":
        return "Логічний конектор повинен поєднувати щонайменше 2 різні асоціації.";
      case "CONSTRAINT_UNKNOWN_ASSOCIATION":
        return "Логічний конектор посилається на невідому асоціацію.";
      case "CONSTRAINT_NO_COMMON_ENTITY":
        return "Логічний конектор поєднує асоціації без спільної сутності.";
      case "CONSTRAINT_INCLUSION_INVALID_SOURCE":
        return "Вихідна асоціація обмеження включення (⇒) повинна належати до пов'язаних асоціацій.";
      default:
        return diag.message;
    }
  }

  switch (diag.code) {
    case "INHERITANCE_UNKNOWN_PARENT":
      return "Inheritance references an unknown parent entity.";
    case "INHERITANCE_NO_CHILDREN":
      return "An inheritance relation has no child entities.";
    case "INHERITANCE_SELF":
      return "An entity cannot inherit from itself.";
    case "INHERITANCE_UNKNOWN_CHILD":
      return "Inheritance references an unknown child entity.";
    case "INHERITANCE_CYCLE":
      return "Inheritance cycle detected in the entity hierarchy.";
    case "EMPTY_ENTITY_NAME":
      return "An entity must have a name.";
    case "DUPLICATE_ENTITY_NAME":
      return diag.message.replace(
        "Nom d'entité en doublon :",
        "Duplicate entity name:",
      );
    case "ENTITY_MISSING_PK":
      return diag.message
        .replace("L'entité «", 'Entity "')
        .replace(
          "» ne possède aucun identifiant (clé primaire).",
          '" has no primary key.',
        );
    case "EMPTY_ATTRIBUTE_NAME":
      return "An attribute is missing a name.";
    case "DUPLICATE_ATTRIBUTE_NAME":
      return diag.message
        .replace("Attribut en doublon «", 'Duplicate attribute "')
        .replace("» dans l'entité «", '" in entity "')
        .replace("» dans l'association «", '" in association "')
        .replace("».", '".');
    case "EMPTY_ASSOCIATION_NAME":
      return "An association must have a name.";
    case "DUPLICATE_ASSOCIATION_NAME":
      return diag.message.replace(
        "Nom d'association en doublon :",
        "Duplicate association name:",
      );
    case "ASSOCIATION_TOO_FEW_LINKS":
      return diag.message
        .replace("L'association «", 'Association "')
        .replace(
          "» doit relier au moins 2 pattes d'entité.",
          '" must link at least 2 entities.',
        );
    case "ASSOCIATION_UNKNOWN_ENTITY":
      return "An association references an unknown entity.";
    case "INVALID_CARDINALITY":
      return diag.message
        .replace("Cardinalité invalide", "Invalid cardinality")
        .replace("sur l'association «", 'on association "')
        .replace("».", '".');
    case "RELATIVE_ID_NON_BINARY":
      return "A relative identifier requires a binary association.";
    case "RELATIVE_ID_INVALID_CARDINALITY":
      return "A relative identifier must have a maximum cardinality of 1 (e.g. 1,1).";
    case "ASSOCIATION_PROPERTIES_ON_FUNCTIONAL":
      return "A functional (1-N / 1-1) association carries attributes: they will migrate to the table holding the foreign key.";
    case "RELATIVE_ID_CYCLE":
      return "Relative identifier cycle detected.";
    case "CONSTRAINT_TOO_FEW_ASSOCIATIONS":
      return "A logical constraint must link at least 2 distinct associations.";
    case "CONSTRAINT_UNKNOWN_ASSOCIATION":
      return "A logical constraint references an unknown association.";
    case "CONSTRAINT_NO_COMMON_ENTITY":
      return "This logical constraint links associations that do not share a common entity.";
    case "CONSTRAINT_INCLUSION_INVALID_SOURCE":
      return "The source association of an inclusion (⇒) constraint must be one of its linked associations.";
    default:
      return diag.message;
  }
}
