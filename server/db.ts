import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { SEED_PACKS } from './defaultCatalogData';
import { DEFAULT_ITEM_CATEGORIES } from '../src/lib/itemCategories';
import { getDefaultSlotForTab, inferParentTabForSlot } from '../src/lib/wardrobeTabs';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'gamezone.db');
export const db = new DatabaseSync(DB_PATH);

export const OREN_BUILDER_UID = 'oren_builder_official';
export const OREN_BUILDER_USERNAME = 'אורן הבנאי';
export const OREN_BUILDER_USERNAME_LOWER = 'אורן הבנאי';
export const OREN_BUILDER_SPECIES = 'species_oren_builder';
// Deliberately malformed hash (no salt:key separator) so verifySecret() can never match any password or recovery code
export const OREN_BUILDER_LOCKED_HASH = '!LOCKED_SYSTEM_CHARACTER!';

const OREN_BUILDER_DEFAULT_THEME = 'dojo_warm';
const OREN_BUILDER_DEFAULT_HOME_ITEMS = [
  { uid: 'oren_hm_rug', itemId: 'furn_s2_20', x: 50, y: 76 },
  { uid: 'oren_hm_fireplace', itemId: 'furn_s1_11', x: 50, y: 58 },
  { uid: 'oren_hm_window', itemId: 'furn_s1_19', x: 24, y: 40 },
  { uid: 'oren_hm_painting', itemId: 'furn_s1_39', x: 76, y: 40 },
  { uid: 'oren_hm_clock', itemId: 'furn_s1_25', x: 50, y: 34 },
  { uid: 'oren_hm_bookshelf', itemId: 'furn_s1_04', x: 16, y: 66 },
  { uid: 'oren_hm_chest', itemId: 'furn_s2_05', x: 82, y: 68 },
  { uid: 'oren_hm_sofa', itemId: 'furn_s1_02', x: 30, y: 76 },
  { uid: 'oren_hm_table', itemId: 'furn_s1_06', x: 58, y: 80 },
  { uid: 'oren_hm_chair', itemId: 'furn_s1_07', x: 71, y: 80 },
  { uid: 'oren_hm_lamp', itemId: 'furn_s1_10', x: 13, y: 76 },
  { uid: 'oren_hm_plant', itemId: 'furn_s1_12', x: 88, y: 78 },
  { uid: 'oren_hm_lantern', itemId: 'furn_s1_42', x: 40, y: 65 },
];

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    uid TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    username_lower TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    recovery_code_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    coins INTEGER NOT NULL DEFAULT 1000,
    total_earned INTEGER NOT NULL DEFAULT 1000,
    total_spent INTEGER NOT NULL DEFAULT 0,
    packs_opened INTEGER NOT NULL DEFAULT 0,
    wins_count INTEGER NOT NULL DEFAULT 0,
    losses_count INTEGER NOT NULL DEFAULT 0,
    draws_count INTEGER NOT NULL DEFAULT 0,
    xp INTEGER NOT NULL DEFAULT 0,
    level INTEGER NOT NULL DEFAULT 1,
    rating INTEGER NOT NULL DEFAULT 1000,
    win_streak INTEGER NOT NULL DEFAULT 0,
    best_win_streak INTEGER NOT NULL DEFAULT 0,
    daily_streak INTEGER NOT NULL DEFAULT 0,
    last_daily_claim_ms INTEGER,
    last_minigame_ms INTEGER,
    avatar_key TEXT NOT NULL DEFAULT 'default',
    background_key TEXT NOT NULL DEFAULT 'default',
    skin_key TEXT NOT NULL DEFAULT 'default',
    decoration_key TEXT NOT NULL DEFAULT 'none',
    effect_key TEXT NOT NULL DEFAULT 'none',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS catalog_cards (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    rarity TEXT NOT NULL,
    coin_value INTEGER NOT NULL,
    description TEXT NOT NULL,
    image_url TEXT NOT NULL DEFAULT '',
    element TEXT NOT NULL,
    power INTEGER NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    archived_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS catalog_packs (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    tier TEXT NOT NULL,
    price INTEGER NOT NULL,
    card_count INTEGER NOT NULL DEFAULT 5,
    accent_color TEXT NOT NULL,
    odds_common INTEGER NOT NULL,
    odds_rare INTEGER NOT NULL,
    odds_epic INTEGER NOT NULL,
    odds_legendary INTEGER NOT NULL,
    active INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS user_cards (
    user_id TEXT NOT NULL,
    card_id TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 0,
    first_acquired_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, card_id),
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS transactions (
    tx_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    type TEXT NOT NULL,
    amount INTEGER NOT NULL,
    balance_after INTEGER NOT NULL,
    description TEXT NOT NULL,
    ref_id TEXT,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS friendships (
    id TEXT PRIMARY KEY,
    user_a TEXT NOT NULL,
    user_b TEXT NOT NULL,
    requester_uid TEXT NOT NULL,
    recipient_uid TEXT NOT NULL,
    requester_username TEXT NOT NULL,
    recipient_username TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS gifts (
    id TEXT PRIMARY KEY,
    sender_uid TEXT NOT NULL,
    sender_username TEXT NOT NULL,
    recipient_uid TEXT NOT NULL,
    recipient_username TEXT NOT NULL,
    card_id TEXT NOT NULL,
    card_name TEXT NOT NULL,
    rarity TEXT NOT NULL,
    status TEXT NOT NULL,
    message TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS blocked_users (
    blocker_uid TEXT NOT NULL,
    blocked_uid TEXT NOT NULL,
    blocked_username TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    PRIMARY KEY (blocker_uid, blocked_uid),
    FOREIGN KEY (blocker_uid) REFERENCES users(uid) ON DELETE CASCADE,
    FOREIGN KEY (blocked_uid) REFERENCES users(uid) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS user_pet_food (
    user_id TEXT NOT NULL,
    food_id TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, food_id),
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS trades (
    id TEXT PRIMARY KEY,
    sender_uid TEXT NOT NULL,
    sender_username TEXT NOT NULL,
    recipient_uid TEXT NOT NULL,
    recipient_username TEXT NOT NULL,
    offer_card_id TEXT NOT NULL,
    offer_card_name TEXT NOT NULL,
    offer_rarity TEXT NOT NULL,
    request_card_id TEXT NOT NULL,
    request_card_name TEXT NOT NULL,
    request_rarity TEXT NOT NULL,
    status TEXT NOT NULL,
    message TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    recipient_uid TEXT NOT NULL,
    sender_uid TEXT NOT NULL,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    read INTEGER NOT NULL DEFAULT 0,
    ref_id TEXT,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS battles (
    id TEXT PRIMARY KEY,
    mode TEXT NOT NULL,
    player_a TEXT NOT NULL,
    player_a_username TEXT NOT NULL,
    player_b TEXT NOT NULL,
    player_b_username TEXT NOT NULL,
    winner_uid TEXT,
    score_a INTEGER NOT NULL DEFAULT 0,
    score_b INTEGER NOT NULL DEFAULT 0,
    rounds_json TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'active',
    created_at INTEGER NOT NULL,
    finished_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS battle_challenges (
    id TEXT PRIMARY KEY,
    challenger_uid TEXT NOT NULL,
    challenger_username TEXT NOT NULL,
    target_uid TEXT NOT NULL,
    target_username TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    battle_id TEXT,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_missions (
    user_id TEXT NOT NULL,
    date_key TEXT NOT NULL,
    mission_id TEXT NOT NULL,
    progress INTEGER NOT NULL DEFAULT 0,
    claimed INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, date_key, mission_id),
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS owned_cosmetics (
    user_id TEXT NOT NULL,
    item_id TEXT NOT NULL,
    acquired_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, item_id),
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS direct_messages (
    id TEXT PRIMARY KEY,
    sender_uid TEXT NOT NULL,
    recipient_uid TEXT NOT NULL,
    body TEXT NOT NULL,
    read INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS island_rewards (
    user_id TEXT NOT NULL,
    island_id TEXT NOT NULL,
    last_claimed_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, island_id),
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS island_secrets (
    user_id TEXT NOT NULL,
    secret_id TEXT NOT NULL,
    discovered_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, secret_id),
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS user_special_claims (
    user_id TEXT NOT NULL,
    claim_id TEXT NOT NULL,
    claimed_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, claim_id),
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS saved_outfits (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    data_json TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS clothing_transforms (
    item_id TEXT PRIMARY KEY,
    offset_x REAL NOT NULL DEFAULT 0,
    offset_y REAL NOT NULL DEFAULT 0,
    width REAL NOT NULL,
    height REAL NOT NULL,
    scale REAL NOT NULL DEFAULT 1,
    rotation REAL NOT NULL DEFAULT 0,
    layer TEXT NOT NULL DEFAULT 'front',
    display_order INTEGER NOT NULL DEFAULT 0,
    updated_by TEXT,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS clothing_monster_transforms (
    item_id TEXT NOT NULL,
    species_id TEXT NOT NULL,
    offset_x REAL NOT NULL DEFAULT 0,
    offset_y REAL NOT NULL DEFAULT 0,
    width REAL NOT NULL,
    height REAL NOT NULL,
    scale REAL NOT NULL DEFAULT 1,
    rotation REAL NOT NULL DEFAULT 0,
    layer TEXT NOT NULL DEFAULT 'front',
    display_order INTEGER NOT NULL DEFAULT 0,
    updated_by TEXT,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (item_id, species_id)
  );

  CREATE TABLE IF NOT EXISTS user_clothing_transforms (
    user_id TEXT NOT NULL,
    item_id TEXT NOT NULL,
    offset_x REAL NOT NULL DEFAULT 0,
    offset_y REAL NOT NULL DEFAULT 0,
    width REAL NOT NULL,
    height REAL NOT NULL,
    scale REAL NOT NULL DEFAULT 1,
    rotation REAL NOT NULL DEFAULT 0,
    layer TEXT NOT NULL DEFAULT 'front',
    display_order INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, item_id),
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS clothing_edit_permissions (
    item_id TEXT PRIMARY KEY,
    allow_personal_edit INTEGER NOT NULL DEFAULT 1,
    updated_by TEXT,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS cosmetic_overrides (
    id TEXT PRIMARY KEY,
    slot TEXT NOT NULL,
    category_id TEXT NOT NULL DEFAULT '',
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    price_coins INTEGER NOT NULL DEFAULT 0,
    rarity TEXT NOT NULL DEFAULT 'common',
    source TEXT NOT NULL DEFAULT 'shop',
    image_src TEXT NOT NULL DEFAULT '',
    swatch TEXT NOT NULL DEFAULT '#7C3AED',
    secondary TEXT NOT NULL DEFAULT '#FFFFFF',
    layer TEXT NOT NULL DEFAULT 'front',
    overlay_rect_json TEXT NOT NULL DEFAULT '',
    event_id TEXT NOT NULL DEFAULT '',
    free_starter INTEGER NOT NULL DEFAULT 0,
    is_custom INTEGER NOT NULL DEFAULT 0,
    archived INTEGER NOT NULL DEFAULT 0,
    updated_by TEXT,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS item_categories (
    id TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    icon TEXT NOT NULL DEFAULT 'sparkles',
    parent_tab TEXT NOT NULL DEFAULT 'shirts',
    default_slot TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_builtin INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS uploaded_images (
    filename TEXT PRIMARY KEY,
    mime_type TEXT NOT NULL,
    byte_size INTEGER NOT NULL,
    uploaded_by TEXT,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_currency_logs (
    id TEXT PRIMARY KEY,
    admin_uid TEXT NOT NULL,
    admin_username TEXT NOT NULL,
    target_uid TEXT NOT NULL,
    target_username TEXT NOT NULL,
    action TEXT NOT NULL,
    previous_balance INTEGER NOT NULL,
    new_balance INTEGER NOT NULL,
    amount_changed INTEGER NOT NULL,
    reason TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS catalog_pets (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL,
    price INTEGER NOT NULL DEFAULT 300,
    rarity TEXT NOT NULL DEFAULT 'rare',
    move_style TEXT NOT NULL DEFAULT 'hop',
    allow_duplicates INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_pets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    pet_id TEXT NOT NULL,
    custom_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'home',
    hunger INTEGER NOT NULL DEFAULT 100,
    happiness INTEGER NOT NULL DEFAULT 100,
    last_fed_at INTEGER,
    feed_count INTEGER NOT NULL DEFAULT 0,
    home_x REAL NOT NULL DEFAULT 50,
    home_y REAL NOT NULL DEFAULT 68,
    acquired_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE,
    FOREIGN KEY (pet_id) REFERENCES catalog_pets(id)
  );

  CREATE TABLE IF NOT EXISTS deleted_catalog_items (
    item_type TEXT NOT NULL,
    item_id TEXT NOT NULL,
    deleted_at INTEGER NOT NULL,
    PRIMARY KEY (item_type, item_id)
  );

  CREATE TABLE IF NOT EXISTS admin_change_log (
    id TEXT PRIMARY KEY,
    batch_id TEXT NOT NULL,
    seq INTEGER NOT NULL,
    timestamp INTEGER NOT NULL,
    admin_uid TEXT,
    admin_username TEXT,
    operation TEXT NOT NULL,
    category TEXT NOT NULL,
    item_id TEXT NOT NULL,
    item_name TEXT NOT NULL DEFAULT '',
    before_json TEXT,
    after_json TEXT,
    image_paths_json TEXT NOT NULL DEFAULT '[]',
    config_changes_json TEXT NOT NULL DEFAULT '[]',
    source TEXT NOT NULL DEFAULT 'admin',
    synced INTEGER NOT NULL DEFAULT 0,
    synced_at INTEGER,
    sync_batch_id TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_tx_user_time ON transactions(user_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_notif_recip ON notifications(recipient_uid, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_battles_players ON battles(player_a, player_b, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_challenges_target ON battle_challenges(target_uid, status, expires_at DESC);
  CREATE INDEX IF NOT EXISTS idx_dm_pair ON direct_messages(sender_uid, recipient_uid, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_saved_outfits_user ON saved_outfits(user_id, updated_at DESC);
  CREATE INDEX IF NOT EXISTS idx_currency_logs_time ON admin_currency_logs(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_currency_logs_target ON admin_currency_logs(target_uid, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_user_pets_user ON user_pets(user_id, acquired_at DESC);
  CREATE INDEX IF NOT EXISTS idx_admin_change_log_time ON admin_change_log(timestamp DESC, seq DESC);
  CREATE INDEX IF NOT EXISTS idx_admin_change_log_synced ON admin_change_log(synced, timestamp DESC);
  CREATE INDEX IF NOT EXISTS idx_admin_change_log_item ON admin_change_log(category, item_id, timestamp DESC);

  CREATE TABLE IF NOT EXISTS surf_progress (
    user_id TEXT PRIMARY KEY,
    best_score_practice INTEGER NOT NULL DEFAULT 0,
    best_score_normal INTEGER NOT NULL DEFAULT 0,
    best_score_advanced INTEGER NOT NULL DEFAULT 0,
    total_runs INTEGER NOT NULL DEFAULT 0,
    total_tricks INTEGER NOT NULL DEFAULT 0,
    max_combo INTEGER NOT NULL DEFAULT 0,
    skill_xp INTEGER NOT NULL DEFAULT 0,
    unlocked_boards_json TEXT NOT NULL DEFAULT '["classic_teal"]',
    selected_board TEXT NOT NULL DEFAULT 'classic_teal',
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS surf_sessions (
    session_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    mode TEXT NOT NULL,
    board_id TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    completed_at INTEGER,
    awarded_score INTEGER NOT NULL DEFAULT 0,
    awarded_coins INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active',
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_surf_sessions_user_time ON surf_sessions(user_id, started_at DESC);

  CREATE TABLE IF NOT EXISTS lava_escape_progress (
    user_id TEXT PRIMARY KEY,
    best_score INTEGER NOT NULL DEFAULT 0,
    best_height INTEGER NOT NULL DEFAULT 0,
    total_runs INTEGER NOT NULL DEFAULT 0,
    total_gems INTEGER NOT NULL DEFAULT 0,
    max_combo INTEGER NOT NULL DEFAULT 0,
    skill_xp INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS lava_escape_sessions (
    session_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    completed_at INTEGER,
    awarded_score INTEGER NOT NULL DEFAULT 0,
    awarded_height INTEGER NOT NULL DEFAULT 0,
    awarded_coins INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active',
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_lava_escape_sessions_user_time ON lava_escape_sessions(user_id, started_at DESC);

  CREATE TABLE IF NOT EXISTS whos_there_progress (
    user_id TEXT PRIMARY KEY,
    best_score INTEGER NOT NULL DEFAULT 0,
    total_runs INTEGER NOT NULL DEFAULT 0,
    total_caught INTEGER NOT NULL DEFAULT 0,
    total_mistakes INTEGER NOT NULL DEFAULT 0,
    skill_xp INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS whos_there_sessions (
    session_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    completed_at INTEGER,
    awarded_score INTEGER NOT NULL DEFAULT 0,
    awarded_coins INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active',
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_whos_there_sessions_user_time ON whos_there_sessions(user_id, started_at DESC);

  CREATE TABLE IF NOT EXISTS arena_champion_progress (
    user_id TEXT PRIMARY KEY,
    wins INTEGER NOT NULL DEFAULT 0,
    losses INTEGER NOT NULL DEFAULT 0,
    best_score INTEGER NOT NULL DEFAULT 0,
    total_matches INTEGER NOT NULL DEFAULT 0,
    skill_xp INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS arena_champion_sessions (
    session_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    hero_id TEXT NOT NULL,
    opponent_id TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    completed_at INTEGER,
    outcome TEXT,
    awarded_score INTEGER NOT NULL DEFAULT 0,
    awarded_coins INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active',
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_arena_champion_sessions_user_time ON arena_champion_sessions(user_id, started_at DESC);

  CREATE TABLE IF NOT EXISTS bombit_sessions (
    session_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    map_id TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    completed_at INTEGER,
    placement INTEGER,
    is_draw INTEGER NOT NULL DEFAULT 0,
    coins_awarded INTEGER NOT NULL DEFAULT 0,
    xp_awarded INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active',
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_bombit_sessions_user_time ON bombit_sessions(user_id, started_at DESC);

  CREATE TABLE IF NOT EXISTS bombit_user_settings (
    user_id TEXT PRIMARY KEY,
    controls_json TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS eggplant_escape_progress (
    user_id TEXT PRIMARY KEY,
    crystals INTEGER NOT NULL DEFAULT 0,
    relics INTEGER NOT NULL DEFAULT 0,
    statue_level INTEGER NOT NULL DEFAULT 1,
    best_distance INTEGER NOT NULL DEFAULT 0,
    best_score INTEGER NOT NULL DEFAULT 0,
    total_runs INTEGER NOT NULL DEFAULT 0,
    total_coins INTEGER NOT NULL DEFAULT 0,
    total_crystals_earned INTEGER NOT NULL DEFAULT 0,
    total_chests_opened INTEGER NOT NULL DEFAULT 0,
    total_caught INTEGER NOT NULL DEFAULT 0,
    upgrades_json TEXT NOT NULL DEFAULT '{"magnet":1,"shield":1,"wings":1,"coinBonus":1,"crystalBonus":1}',
    unlocked_cosmetics_json TEXT NOT NULL DEFAULT '["ofir","fedora","none_hat","none_glasses","none_trail"]',
    selected_character TEXT NOT NULL DEFAULT 'ofir',
    selected_hat TEXT NOT NULL DEFAULT 'fedora',
    selected_glasses TEXT NOT NULL DEFAULT 'none_glasses',
    selected_trail TEXT NOT NULL DEFAULT 'none_trail',
    achievements_json TEXT NOT NULL DEFAULT '[]',
    daily_day_key TEXT NOT NULL DEFAULT '',
    daily_progress_json TEXT NOT NULL DEFAULT '{}',
    daily_claimed_json TEXT NOT NULL DEFAULT '[]',
    claimed_week_key TEXT NOT NULL DEFAULT '',
    skill_xp INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS eggplant_escape_sessions (
    session_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    completed_at INTEGER,
    awarded_distance INTEGER NOT NULL DEFAULT 0,
    awarded_score INTEGER NOT NULL DEFAULT 0,
    awarded_coins INTEGER NOT NULL DEFAULT 0,
    awarded_crystals INTEGER NOT NULL DEFAULT 0,
    awarded_relics INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active',
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_eggplant_sessions_user_time ON eggplant_escape_sessions(user_id, started_at DESC);

  CREATE TABLE IF NOT EXISTS eggplant_escape_weekly (
    week_key TEXT NOT NULL,
    user_id TEXT NOT NULL,
    best_score INTEGER NOT NULL DEFAULT 0,
    best_distance INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (week_key, user_id),
    FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_eggplant_weekly_rank ON eggplant_escape_weekly(week_key, best_score DESC, best_distance DESC);
`);

export function withTransaction<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn();
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

function ensureColumn(table: string, column: string, definition: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function runMigrations(): void {
  db.exec('DROP TABLE IF EXISTS lava_raft_sessions;');
  db.exec('DROP TABLE IF EXISTS lava_raft_progress;');
  ensureColumn('users', 'losses_count', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('users', 'draws_count', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('users', 'xp', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('users', 'level', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('users', 'rating', 'INTEGER NOT NULL DEFAULT 1000');
  ensureColumn('users', 'win_streak', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('users', 'best_win_streak', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('users', 'avatar_color', "TEXT NOT NULL DEFAULT 'color_sky'");
  ensureColumn('users', 'avatar_hat', "TEXT NOT NULL DEFAULT 'hat_beanie'");
  ensureColumn('users', 'avatar_outfit', "TEXT NOT NULL DEFAULT 'outfit_scarf'");
  ensureColumn('users', 'avatar_shirt', "TEXT NOT NULL DEFAULT 'shirt_none'");
  ensureColumn('users', 'avatar_pants', "TEXT NOT NULL DEFAULT 'pants_none'");
  ensureColumn('users', 'avatar_shoes', "TEXT NOT NULL DEFAULT 'shoes_none'");
  ensureColumn('users', 'avatar_glasses', "TEXT NOT NULL DEFAULT 'glasses_none'");
  ensureColumn('users', 'avatar_costume', "TEXT NOT NULL DEFAULT 'costume_none'");
  ensureColumn('users', 'avatar_accessory', "TEXT NOT NULL DEFAULT 'acc_none'");
  ensureColumn('users', 'avatar_species', "TEXT NOT NULL DEFAULT 'species_fluff'");
  ensureColumn('users', 'avatar_eye_color', "TEXT NOT NULL DEFAULT 'eyecolor_ink'");
  ensureColumn('users', 'avatar_eyes', "TEXT NOT NULL DEFAULT 'eyes_happy'");
  ensureColumn('users', 'avatar_expression', "TEXT NOT NULL DEFAULT 'expr_smile'");
  ensureColumn('users', 'seen_cosmetics_json', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn('users', 'has_selected_character', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('users', 'room_theme', "TEXT NOT NULL DEFAULT 'cabin_wood'");
  ensureColumn('users', 'home_items_json', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('users', 'last_island_claim_ms', 'INTEGER');
  ensureColumn('users', 'home_privacy', "TEXT NOT NULL DEFAULT 'everyone'");
  ensureColumn('users', 'allow_friend_requests', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('users', 'allow_invites', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('users', 'starter_food_granted', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('users', 'is_system_player', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('gifts', 'item_type', "TEXT NOT NULL DEFAULT 'card'");
  ensureColumn('gifts', 'is_wrapped', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('gifts', 'wrap_style', "TEXT NOT NULL DEFAULT 'classic_box'");
  ensureColumn('gifts', 'wrap_color', "TEXT NOT NULL DEFAULT 'blue'");
  ensureColumn('gifts', 'wrap_pattern', "TEXT NOT NULL DEFAULT 'solid'");
  ensureColumn('gifts', 'opened_at', 'INTEGER');
  ensureColumn('catalog_cards', 'archived_at', 'INTEGER');
  ensureColumn('owned_cosmetics', 'quantity', 'INTEGER NOT NULL DEFAULT 1');

  // Idempotent migration: strip legacy card attribute columns (art_variant, defense, special_ability)
  // while preserving all existing cards, images, names, prices, and user ownership rows.
  const cardCols = (
    db.prepare('PRAGMA table_info(catalog_cards)').all() as Array<{ name: string }>
  ).map((c) => c.name);
  if (
    cardCols.includes('art_variant') ||
    cardCols.includes('defense') ||
    cardCols.includes('special_ability')
  ) {
    const hasArchived = cardCols.includes('archived_at');
    db.exec('PRAGMA foreign_keys = OFF;');
    try {
      withTransaction(() => {
        db.exec(`
          CREATE TABLE catalog_cards_clean (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            rarity TEXT NOT NULL,
            coin_value INTEGER NOT NULL,
            description TEXT NOT NULL,
            image_url TEXT NOT NULL DEFAULT '',
            element TEXT NOT NULL,
            power INTEGER NOT NULL,
            active INTEGER NOT NULL DEFAULT 1,
            archived_at INTEGER
          );
        `);
        db.exec(`
          INSERT INTO catalog_cards_clean
            (id, name, rarity, coin_value, description, image_url, element, power, active, archived_at)
          SELECT
            id,
            name,
            rarity,
            coin_value,
            description,
            image_url,
            CASE WHEN element IN ('fire', 'water', 'snow') THEN element ELSE 'water' END,
            CASE
              WHEN CAST(ROUND(power) AS INTEGER) < 2 THEN 2
              WHEN CAST(ROUND(power) AS INTEGER) > 12 THEN 12
              ELSE CAST(ROUND(power) AS INTEGER)
            END,
            active,
            ${hasArchived ? 'archived_at' : 'NULL'}
          FROM catalog_cards;
        `);
        db.exec('DROP TABLE catalog_cards;');
        db.exec('ALTER TABLE catalog_cards_clean RENAME TO catalog_cards;');
      });
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }

  ensureColumn('catalog_packs', 'image_url', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('catalog_packs', 'torn_image_url', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('catalog_packs', 'card_pool_json', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn('catalog_packs', 'is_special_offer', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('catalog_packs', 'original_price', 'INTEGER');
  ensureColumn('catalog_packs', 'badge_text', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('catalog_packs', 'archived_at', 'INTEGER');
  ensureColumn('uploaded_images', 'category', "TEXT NOT NULL DEFAULT 'legacy'");
  ensureColumn('uploaded_images', 'relative_path', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('item_categories', 'parent_tab', "TEXT NOT NULL DEFAULT 'shirts'");
  ensureColumn('item_categories', 'default_slot', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('cosmetic_overrides', 'category_id', "TEXT NOT NULL DEFAULT ''");
  db.exec('CREATE INDEX IF NOT EXISTS idx_users_rating ON users(rating DESC, wins_count DESC);');

  // One-time non-destructive migration to assign existing item_categories to their real Player Card tabs
  // and normalize sort_order independently per parent_tab. Preserves all existing rows and custom names/icons.
  const catTabMig = db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .get('item_categories_tab_migration_v1') as { value?: string } | undefined;
  if (!catTabMig) {
    withTransaction(() => {
      const existingCats = db
        .prepare('SELECT id, sort_order, is_builtin, created_at FROM item_categories ORDER BY sort_order ASC, created_at ASC')
        .all() as Array<{ id: string; sort_order: number; is_builtin: number; created_at: number }>;

      const byTab = new Map<string, Array<{ id: string; defaultSlot: string }>>();
      for (const row of existingCats) {
        const id = String(row.id);
        const tab = inferParentTabForSlot(id);
        const defaultSlot = row.is_builtin ? id : getDefaultSlotForTab(tab);
        const bucket = byTab.get(tab) || [];
        bucket.push({ id, defaultSlot });
        byTab.set(tab, bucket);
      }

      const updateCatStmt = db.prepare(
        'UPDATE item_categories SET parent_tab = ?, default_slot = ?, sort_order = ? WHERE id = ?',
      );
      for (const [tab, items] of byTab.entries()) {
        for (let i = 0; i < items.length; i++) {
          updateCatStmt.run(tab, items[i].defaultSlot, i, items[i].id);
        }
      }

      db.prepare(`
        INSERT INTO app_settings (key, value) VALUES ('item_categories_tab_migration_v1', 'done')
        ON CONFLICT(key) DO UPDATE SET value = excluded.value
      `).run();
    });
  }

  // Idempotent migration: remove Product Shop tables while preserving all other game systems and custom cards
  const schemaVer = db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .get('catalog_element_version') as { value: string } | undefined;

  if (schemaVer?.value !== 'v4_remove_product_shop') {
    withTransaction(() => {
      // Ensure base card packs exist on fresh databases
      const upsertPack = db.prepare(`
        INSERT INTO catalog_packs
          (id, name, description, tier, price, card_count, accent_color, odds_common, odds_rare, odds_epic, odds_legendary, active)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          name = excluded.name,
          description = excluded.description,
          accent_color = excluded.accent_color
      `);
      for (const p of SEED_PACKS) {
        upsertPack.run(
          p.id,
          p.name,
          p.description,
          p.tier,
          p.price,
          p.cardCount,
          p.accentColor,
          p.oddsCommon,
          p.oddsRare,
          p.oddsEpic,
          p.oddsLegendary,
          p.active ? 1 : 0,
        );
      }

      // Only clear old seeded cards if upgrading from earlier than v3_custom_cards_only
      if (schemaVer?.value !== 'v3_custom_cards_only') {
        db.prepare('DELETE FROM catalog_cards').run();
        db.prepare('DELETE FROM user_cards WHERE card_id NOT IN (SELECT id FROM catalog_cards)').run();
        db.prepare("UPDATE catalog_packs SET card_pool_json = '[]'").run();
      }

      // Permanently drop Product Shop-only tables (clothing, furniture, cards, accounts, and transactions remain untouched)
      db.exec('DROP TABLE IF EXISTS user_inventory;');
      db.exec('DROP TABLE IF EXISTS catalog_products;');

      db.prepare(`
        INSERT INTO app_settings (key, value) VALUES ('catalog_element_version', 'v4_remove_product_shop')
        ON CONFLICT(key) DO UPDATE SET value = excluded.value
      `).run();
    });
  }

  // Idempotent seed for the 3 initial pets (INSERT OR IGNORE preserves all admin edits and skips permanently deleted IDs)
  const deletedPetIds = new Set(
    (
      db
        .prepare("SELECT item_id FROM deleted_catalog_items WHERE item_type = 'pet'")
        .all() as Array<{ item_id: string }>
    ).map((r) => String(r.item_id)),
  );
  const now = Date.now();
  const seedPet = db.prepare(`
    INSERT OR IGNORE INTO catalog_pets
      (id, name, description, image_url, price, rarity, move_style, allow_duplicates, active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?)
  `);
  if (!deletedPetIds.has('pet_el_primo')) {
    seedPet.run(
      'pet_el_primo',
      'אל פרימוווווו',
      'מתאבק אגדי וזעיר שקופץ בהתלהבות לכל מקום אחרי הבעלים שלו.',
      '/assets/aistudio/image_302262bb.png',
      350,
      'epic',
      'hop',
      now,
      now,
    );
  }
  if (!deletedPetIds.has('pet_master_dodo')) {
    seedPet.run(
      'pet_master_dodo',
      'מאסטר דודו',
      'ציפור דודו חכמה עם משקפיים שמדלגת ומנפנפת בכנפיים בדרך לכל הרפתקה.',
      '/assets/aistudio/image_304622e5.png',
      450,
      'legendary',
      'flutter',
      now,
      now,
    );
  }
  if (!deletedPetIds.has('pet_mighty_eggplant')) {
    seedPet.run(
      'pet_mighty_eggplant',
      'חציל אדיר',
      'חציל מלכותי ומשעשע עם משקפיים עגולים שמתנדנד בשמחה לצדך.',
      '/assets/aistudio/image_aadd05da.png',
      250,
      'rare',
      'wobble',
      now,
      now,
    );
  }

  // Additive Pet Friendship progression migrations (preserves all existing pet rows, IDs, rarities, and player data)
  ensureColumn('catalog_pets', 'base_stat_power', 'INTEGER NOT NULL DEFAULT 50');
  ensureColumn('catalog_pets', 'base_stat_charm', 'INTEGER NOT NULL DEFAULT 50');
  ensureColumn('catalog_pets', 'base_stat_energy', 'INTEGER NOT NULL DEFAULT 50');
  ensureColumn('catalog_pets', 'friendship_xp_per_level', 'INTEGER NOT NULL DEFAULT 100');
  ensureColumn('catalog_pets', 'friendship_max_level', 'INTEGER NOT NULL DEFAULT 10');

  ensureColumn('user_pets', 'friendship_points', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('user_pets', 'friendship_level', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('user_pets', 'last_play_at', 'INTEGER');
  ensureColumn('user_pets', 'last_interact_at', 'INTEGER');
  ensureColumn('user_pets', 'last_walk_credit_at', 'INTEGER');
  ensureColumn('user_pets', 'last_time_credit_at', 'INTEGER');
  ensureColumn('user_pets', 'play_count', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('user_pets', 'interact_count', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('user_pets', 'time_together_ms', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('user_pets', 'daily_friendship_key', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('user_pets', 'daily_friendship_points', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('user_pets', 'energy', 'INTEGER NOT NULL DEFAULT 92');
  ensureColumn('user_pets', 'health', 'INTEGER NOT NULL DEFAULT 100');
  ensureColumn('user_pets', 'last_energy_at', 'INTEGER');
  ensureColumn('user_pets', 'last_rest_at', 'INTEGER');

  // Remove legacy Animal Encyclopedia table and columns if present in existing databases
  db.exec('DROP TABLE IF EXISTS user_pet_discoveries;');
  const legacyPetCols = new Set(
    (db.prepare('PRAGMA table_info(catalog_pets)').all() as Array<{ name: string }>).map((c) => c.name),
  );
  for (const col of ['encyclopedia_visible', 'personality', 'fun_fact', 'habitat', 'favorite_food']) {
    if (legacyPetCols.has(col)) {
      db.exec(`ALTER TABLE catalog_pets DROP COLUMN ${col};`);
    }
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS dojo_progress (
      user_id TEXT PRIMARY KEY,
      belt_id TEXT NOT NULL DEFAULT 'none',
      belt_points INTEGER NOT NULL DEFAULT 0,
      dojo_wins INTEGER NOT NULL DEFAULT 0,
      dojo_losses INTEGER NOT NULL DEFAULT 0,
      dojo_draws INTEGER NOT NULL DEFAULT 0,
      practice_wins INTEGER NOT NULL DEFAULT 0,
      practice_losses INTEGER NOT NULL DEFAULT 0,
      practice_draws INTEGER NOT NULL DEFAULT 0,
      sensei_attempts INTEGER NOT NULL DEFAULT 0,
      sensei_wins INTEGER NOT NULL DEFAULT 0,
      sensei_progress INTEGER NOT NULL DEFAULT 0,
      is_ninja INTEGER NOT NULL DEFAULT 0,
      tutorial_completed INTEGER NOT NULL DEFAULT 0,
      ninja_mask_unlocked INTEGER NOT NULL DEFAULT 0,
      achievements_json TEXT NOT NULL DEFAULT '[]',
      best_streak INTEGER NOT NULL DEFAULT 0,
      current_streak INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
    );
  `);

  seedOrenBuilderAccount();

  // Backfill owned_cosmetics.quantity so any already-placed furniture copies from before
  // quantity tracking are preserved without loss or reset (never reduces quantity).
  try {
    const usersWithHomes = db
      .prepare("SELECT uid, home_items_json FROM users WHERE home_items_json IS NOT NULL AND home_items_json != ''")
      .all() as Array<{ uid: string; home_items_json: string }>;
    const getQtyStmt = db.prepare('SELECT quantity FROM owned_cosmetics WHERE user_id = ? AND item_id = ?');
    const bumpQtyStmt = db.prepare(
      'UPDATE owned_cosmetics SET quantity = ? WHERE user_id = ? AND item_id = ? AND quantity < ?',
    );
    const ensureMinOneStmt = db.prepare('UPDATE owned_cosmetics SET quantity = 1 WHERE quantity IS NULL OR quantity < 1');
    ensureMinOneStmt.run();
    for (const u of usersWithHomes) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(u.home_items_json);
      } catch {
        continue;
      }
      if (!Array.isArray(parsed)) continue;
      const counts = new Map<string, number>();
      for (const entry of parsed) {
        if (!entry || typeof entry !== 'object') continue;
        const itemId = typeof (entry as { itemId?: unknown }).itemId === 'string'
          ? (entry as { itemId: string }).itemId
          : '';
        if (!itemId) continue;
        counts.set(itemId, (counts.get(itemId) || 0) + 1);
      }
      for (const [itemId, placedCount] of counts.entries()) {
        const row = getQtyStmt.get(u.uid, itemId) as { quantity?: number } | undefined;
        if (row && Number(row.quantity || 1) < placedCount) {
          bumpQtyStmt.run(placedCount, u.uid, itemId, placedCount);
        }
      }
    }
  } catch {
    // Non-fatal backfill guard
  }
}

function seedOrenBuilderAccount(): void {
  const now = Date.now();
  const homeItemsJson = JSON.stringify(OREN_BUILDER_DEFAULT_HOME_ITEMS);
  const existingByUid = db
    .prepare('SELECT uid, home_items_json FROM users WHERE uid = ?')
    .get(OREN_BUILDER_UID) as { uid: string; home_items_json?: string } | undefined;

  if (!existingByUid) {
    const conflictByName = db
      .prepare('SELECT uid FROM users WHERE username_lower = ?')
      .get(OREN_BUILDER_USERNAME_LOWER) as { uid: string } | undefined;
    if (conflictByName && conflictByName.uid !== OREN_BUILDER_UID) {
      return;
    }

    withTransaction(() => {
      db.prepare(`
        INSERT OR IGNORE INTO users (
          uid, username, username_lower, password_hash, recovery_code_hash,
          role, is_system_player, coins, total_earned, total_spent, packs_opened,
          wins_count, losses_count, draws_count, xp, level, rating,
          win_streak, best_win_streak, daily_streak,
          avatar_species, avatar_color, avatar_eye_color, avatar_eyes, avatar_expression,
          avatar_hat, avatar_outfit, avatar_shirt, avatar_pants, avatar_shoes,
          avatar_glasses, avatar_costume, avatar_accessory,
          has_selected_character, room_theme, home_items_json,
          home_privacy, allow_friend_requests, allow_invites,
          created_at, updated_at
        ) VALUES (
          ?, ?, ?, ?, ?,
          'user', 1, 1250, 1250, 0, 14,
          18, 7, 3, 2400, 12, 1180,
          2, 5, 1,
          ?, 'color_sky', 'eyecolor_ink', 'eyes_happy', 'expr_smile',
          'hat_none', 'outfit_none', 'shirt_none', 'pants_none', 'shoes_none',
          'glasses_none', 'costume_none', 'acc_none',
          1, ?, ?,
          'everyone', 1, 1,
          ?, ?
        )
      `).run(
        OREN_BUILDER_UID,
        OREN_BUILDER_USERNAME,
        OREN_BUILDER_USERNAME_LOWER,
        OREN_BUILDER_LOCKED_HASH,
        OREN_BUILDER_LOCKED_HASH,
        OREN_BUILDER_SPECIES,
        OREN_BUILDER_DEFAULT_THEME,
        homeItemsJson,
        now,
        now,
      );

      // Ensure Oren Builder owns the theme and furniture placed in his cave
      const ownStmt = db.prepare(
        'INSERT OR IGNORE INTO owned_cosmetics (user_id, item_id, acquired_at) VALUES (?, ?, ?)',
      );
      ownStmt.run(OREN_BUILDER_UID, OREN_BUILDER_DEFAULT_THEME, now);
      for (const item of OREN_BUILDER_DEFAULT_HOME_ITEMS) {
        ownStmt.run(OREN_BUILDER_UID, item.itemId, now);
      }
    });
    return;
  }

  // Enforce immutable identity & takeover lock on every startup while keeping friendships/gifts/DMs intact
  const hasHomeItems = Boolean(existingByUid.home_items_json && existingByUid.home_items_json.trim().length > 2);
  withTransaction(() => {
    db.prepare(`
      UPDATE users
      SET username = ?,
          username_lower = ?,
          password_hash = ?,
          recovery_code_hash = ?,
          role = 'user',
          is_system_player = 1,
          avatar_species = ?,
          avatar_hat = 'hat_none',
          avatar_outfit = 'outfit_none',
          avatar_shirt = 'shirt_none',
          avatar_pants = 'pants_none',
          avatar_shoes = 'shoes_none',
          avatar_glasses = 'glasses_none',
          avatar_costume = 'costume_none',
          avatar_accessory = 'acc_none',
          has_selected_character = 1,
          home_privacy = 'everyone',
          allow_friend_requests = 1,
          allow_invites = 1,
          room_theme = CASE WHEN room_theme IS NULL OR room_theme = '' THEN ? ELSE room_theme END,
          home_items_json = CASE WHEN ? = 1 THEN home_items_json ELSE ? END
      WHERE uid = ?
    `).run(
      OREN_BUILDER_USERNAME,
      OREN_BUILDER_USERNAME_LOWER,
      OREN_BUILDER_LOCKED_HASH,
      OREN_BUILDER_LOCKED_HASH,
      OREN_BUILDER_SPECIES,
      OREN_BUILDER_DEFAULT_THEME,
      hasHomeItems ? 1 : 0,
      homeItemsJson,
      OREN_BUILDER_UID,
    );
    // Revoke any stray sessions if one ever existed
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(OREN_BUILDER_UID);
    const ownStmt = db.prepare(
      'INSERT OR IGNORE INTO owned_cosmetics (user_id, item_id, acquired_at) VALUES (?, ?, ?)',
    );
    ownStmt.run(OREN_BUILDER_UID, OREN_BUILDER_DEFAULT_THEME, now);
    for (const item of OREN_BUILDER_DEFAULT_HOME_ITEMS) {
      ownStmt.run(OREN_BUILDER_UID, item.itemId, now);
    }
  });
}

function seedDefaultItemCategories(): void {
  const now = Date.now();
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO item_categories (id, label, icon, parent_tab, default_slot, sort_order, is_builtin, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  withTransaction(() => {
    for (const cat of DEFAULT_ITEM_CATEGORIES) {
      stmt.run(
        cat.id,
        cat.label,
        cat.icon,
        cat.parentTab,
        cat.defaultSlot,
        cat.sortOrder,
        cat.isBuiltIn ? 1 : 0,
        now,
        now,
      );
    }
  });
}

runMigrations();
seedDefaultItemCategories();
