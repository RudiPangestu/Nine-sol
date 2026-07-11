using System.Collections.Generic;
using UnityEngine;

public enum GameState { Menu, Play, Pause, Dead, Win }

/// Pusat game: membangun dunia, state machine, UI, waktu (hitstop/slow-mo), musik.
public class GameManager : MonoBehaviour
{
    public static GameManager I;

    public const int LEVEL_LAYER = 8;
    public const int ENTITY_LAYER = 9;
    public const float LEVEL_W = 106.25f;
    public const float ARENA_L = 81.25f;
    public const float BOSS_TRIGGER_X = 83.1f;
    public const float CHECKPOINT_X = 78.75f;
    static readonly Vector2 BOSS_SPAWN = new Vector2(96.25f, 1.9f);
    static readonly Vector2 PLAYER_SPAWN = new Vector2(3.75f, 1.2f);

    public GameState state = GameState.Menu;
    public PlayerController player;
    public Boss boss;
    public readonly List<Foe> Foes = new List<Foe>();
    public bool BossFight;

    float spawnX = PLAYER_SPAWN.x;
    bool checkpointHit;

    Transform worldRoot;
    readonly List<Rect> solids = new List<Rect>();
    Rect bossWallRect;
    GameObject bossWallGo;
    CameraRig rig;

    float hitstopUntil = -1f, slowmoUntil = -1f;
    float winAt = -1f, deadAt = -1f;
    float pluckAt, emberAt;

    // ------------------------------------------------------------
    void Awake()
    {
        I = this;
        Sfx.Init(gameObject);
        SetupCamera();
        BuildWorld();
        state = GameState.Menu;
    }

    void SetupCamera()
    {
        var cam = Camera.main;
        if (cam == null)
        {
            var go = new GameObject("Main Camera");
            go.tag = "MainCamera";
            cam = go.AddComponent<Camera>();
            go.AddComponent<AudioListener>();
        }
        rig = cam.GetComponent<CameraRig>();
        if (rig == null) rig = cam.gameObject.AddComponent<CameraRig>();

        // langit + bulan merah menempel kamera
        var sky = SpriteBank.NewRect("sky", Color.white, new Vector2(34f, 19f),
            Vector3.zero, -100, cam.transform);
        sky.sprite = SpriteBank.VGradient(Pal.Bg, Pal.BgLight);
        sky.transform.localPosition = new Vector3(0f, 0f, 10f);

        var glow = SpriteBank.NewRect("moonglow", new Color(1f, 0.29f, 0.24f, 0.14f), Vector2.one * 6.5f, Vector3.zero, -95, cam.transform);
        glow.sprite = SpriteBank.Circle(new Color(1f, 0.29f, 0.24f, 0.35f));
        glow.transform.localPosition = new Vector3(6.5f, 4.2f, 10f);
        var moon = SpriteBank.NewRect("moon", Color.white, Vector2.one * 3.4f, Vector3.zero, -94, cam.transform);
        moon.sprite = SpriteBank.Circle(new Color32(201, 58, 46, 255));
        moon.transform.localPosition = new Vector3(6.5f, 4.2f, 10f);
    }

    // ------------------------------------------------------------
    // Pembangunan dunia
    // ------------------------------------------------------------
    public void BuildWorld()
    {
        if (worldRoot != null) Destroy(worldRoot.gameObject);
        CleanupTransient();

        worldRoot = new GameObject("World").transform;
        solids.Clear();
        Foes.Clear();
        BossFight = false;
        checkpointHit = false;
        spawnX = PLAYER_SPAWN.x;
        winAt = deadAt = -1f;
        bossWallGo = null;
        if (rig != null) rig.arenaLock = false;

        // tanah, dinding dunia, platform
        AddSolid(new Rect(-2f, -6f, LEVEL_W + 4f, 6f), visible: true);
        AddSolid(new Rect(-1.5f, 0f, 1.5f, 30f), visible: false);
        AddSolid(new Rect(LEVEL_W, 0f, 1.5f, 30f), visible: false);
        float[][] plats = {
            new[]{16.4f,3.125f,4.7f}, new[]{24.5f,5.06f,4.06f}, new[]{34.8f,3.69f,4.7f},
            new[]{43.4f,5.0f,3.75f}, new[]{50.9f,3.375f,4.375f}, new[]{58.0f,5.56f,4.06f},
            new[]{66.7f,3.44f,4.7f}, new[]{74.5f,5.0f,4.06f},
        };
        foreach (var p in plats) AddPlatform(p[0], p[1], p[2]);

        BuildBackground();
        Random.InitState((int)System.DateTime.Now.Ticks); // latar deterministik, gameplay tetap acak
        BuildHints();

        // musuh
        foreach (float x in new[] { 21.9f, 35.9f, 50.6f, 53.75f, 67.5f, 74.4f })
            Foes.Add(Grunt.Spawn(new Vector2(x, 1.2f), worldRoot));
        Foes.Add(Drone.Spawn(new Vector2(39.4f, 5.0f), worldRoot));
        Foes.Add(Drone.Spawn(new Vector2(58.75f, 6.25f), worldRoot));
        Foes.Add(Drone.Spawn(new Vector2(70.6f, 5.3f), worldRoot));
        boss = Boss.Spawn(BOSS_SPAWN, worldRoot);
        Foes.Add(boss);

        player = PlayerController.Spawn(PLAYER_SPAWN, worldRoot);
        player.ResetAt(PLAYER_SPAWN);
    }

    void CleanupTransient()
    {
        foreach (var o in FindObjectsByType<Projectile>(FindObjectsSortMode.None)) Destroy(o.gameObject);
        foreach (var o in FindObjectsByType<TalismanSeal>(FindObjectsSortMode.None)) Destroy(o.gameObject);
        foreach (var o in FindObjectsByType<Particle>(FindObjectsSortMode.None)) Destroy(o.gameObject);
        foreach (var o in FindObjectsByType<RingFx>(FindObjectsSortMode.None)) Destroy(o.gameObject);
        foreach (var o in FindObjectsByType<FloaterFx>(FindObjectsSortMode.None)) Destroy(o.gameObject);
        foreach (var o in FindObjectsByType<SlashFx>(FindObjectsSortMode.None)) Destroy(o.gameObject);
        foreach (var o in FindObjectsByType<GhostFx>(FindObjectsSortMode.None)) Destroy(o.gameObject);
    }

    void AddSolid(Rect r, bool visible)
    {
        solids.Add(r);
        var go = new GameObject("solid");
        go.transform.SetParent(worldRoot);
        go.layer = LEVEL_LAYER;
        go.transform.position = new Vector3(r.x + r.width / 2f, r.y + r.height / 2f, 0f);
        var col = go.AddComponent<BoxCollider2D>();
        col.size = new Vector2(r.width, r.height);
        if (visible)
        {
            SpriteBank.NewRect("fill", Pal.SteelDark, new Vector2(r.width, r.height), go.transform.position, 10, go.transform);
            SpriteBank.NewRect("edge", new Color(Pal.Cyan.r, Pal.Cyan.g, Pal.Cyan.b, 0.4f),
                new Vector2(r.width, 0.06f),
                new Vector3(r.x + r.width / 2f, r.y + r.height - 0.03f, 0f), 11, go.transform);
        }
    }

    void AddPlatform(float cx, float topY, float w)
    {
        const float TH = 0.44f;
        var go = new GameObject("platform");
        go.transform.SetParent(worldRoot);
        go.layer = LEVEL_LAYER;
        go.transform.position = new Vector3(cx, topY - TH / 2f, 0f);
        var col = go.AddComponent<BoxCollider2D>();
        col.size = new Vector2(w, TH);
        col.usedByEffector = true;
        go.AddComponent<PlatformEffector2D>(); // satu arah: bisa dilompati dari bawah
        SpriteBank.NewRect("fill", Pal.SteelDark, new Vector2(w, TH), go.transform.position, 10, go.transform);
        SpriteBank.NewRect("edge", new Color(Pal.Cyan.r, Pal.Cyan.g, Pal.Cyan.b, 0.4f),
            new Vector2(w - 0.1f, 0.05f), new Vector3(cx, topY - 0.025f, 0f), 11, go.transform);
    }

    void BuildBackground()
    {
        var backdrop = SpriteBank.Load("backdrop");
        if (backdrop != null)
        {
            // artwork Nano Banana: tiga panel berdampingan dengan paralaks
            float h = 14f, sc = h / backdrop.bounds.size.y;
            float w = backdrop.bounds.size.x * sc;
            for (int i = -1; i <= 1; i++)
            {
                var go = new GameObject("backdrop" + i);
                go.transform.SetParent(worldRoot);
                var sr = go.AddComponent<SpriteRenderer>();
                sr.sprite = backdrop;
                sr.sortingOrder = -85;
                sr.color = new Color(1f, 1f, 1f, 0.9f);
                go.transform.localScale = new Vector3(sc * (i == 0 ? 1f : -1f), sc, 1f); // panel tepi dicermin agar sambungan mulus
                var pl = go.AddComponent<ParallaxLayer>();
                pl.factor = 0.85f;
                pl.basePos = new Vector2(i * w, 6.2f);
            }
            return;
        }

        // fallback prosedural: menara jauh + bambu
        Random.InitState(7);
        for (int i = 0; i < 14; i++)
        {
            float bx = Random.Range(-14f, 30f);
            float h = Random.Range(3f, 9f), w = Random.Range(1.6f, 4f);
            var sr = SpriteBank.NewRect("tower", new Color32(13, 20, 31, 255),
                new Vector2(w, h), new Vector3(0f, h / 2f, 0f), -80, worldRoot);
            var pl = sr.gameObject.AddComponent<ParallaxLayer>();
            pl.factor = 0.82f;
            pl.basePos = new Vector2(bx, h / 2f);
        }
        for (int i = 0; i < 40; i++)
        {
            float bx = Random.Range(-30f, 60f);
            float h = Random.Range(4.4f, 10.3f);
            var sr = SpriteBank.NewRect("bamboo", new Color32(17, 33, 42, 255),
                new Vector2(Random.Range(0.16f, 0.34f), h), new Vector3(0f, h / 2f, 0f), -70, worldRoot);
            var pl = sr.gameObject.AddComponent<ParallaxLayer>();
            pl.factor = 0.45f;
            pl.basePos = new Vector2(bx, h / 2f);
        }
        for (int i = 0; i < 12; i++)
        {
            float bx = Random.Range(-10f, 50f);
            var sr = SpriteBank.NewRect("lantern", new Color(1f, 0.47f, 0.31f, 0.75f),
                new Vector2(0.19f, 0.31f), Vector3.zero, -65, worldRoot);
            var pl = sr.gameObject.AddComponent<ParallaxLayer>();
            pl.factor = 0.65f;
            pl.basePos = new Vector2(bx, Random.Range(6f, 12f));
        }
    }

    void BuildHints()
    {
        (float x, string txt)[] hints = {
            (4.7f,  "A/D gerak · SPACE lompat 2x"),
            (16.25f,"J serang · L dash (kebal)"),
            (28.1f, "K TANGKIS saat musuh menebas!"),
            (40.6f, "Meter 符 penuh → I: tempel & ledak"),
            (54.7f, "H heal (1 Qi) · Qi dari tangkis sempurna"),
            (76.9f, "MERAH tak tertangkis — dash! Boss →"),
        };
        foreach (var h in hints)
        {
            var go = new GameObject("hint");
            go.transform.SetParent(worldRoot);
            go.transform.position = new Vector3(h.x, 6.6f, 0f);
            var tm = go.AddComponent<TextMesh>();
            tm.text = h.txt;
            tm.color = new Color(Pal.White.r, Pal.White.g, Pal.White.b, 0.5f);
            tm.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            tm.fontSize = 48;
            tm.characterSize = 0.022f;
            tm.anchor = TextAnchor.MiddleCenter;
            var mr = go.GetComponent<MeshRenderer>();
            mr.sharedMaterial = tm.font.material;
            mr.sortingOrder = 5;
        }
    }

    // ------------------------------------------------------------
    // API dunia
    // ------------------------------------------------------------
    public bool PointInSolid(Vector2 p)
    {
        foreach (var r in solids) if (r.Contains(p)) return true;
        return false;
    }

    public void Shake(float amp) { if (rig != null) rig.Shake(amp); }
    public void HitStop(float dur) => hitstopUntil = Mathf.Max(hitstopUntil, Time.realtimeSinceStartup + dur);
    public void SlowMo(float dur) => slowmoUntil = Mathf.Max(slowmoUntil, Time.realtimeSinceStartup + dur);

    public void CheckProgress(float x)
    {
        if (!checkpointHit && x > CHECKPOINT_X)
        {
            checkpointHit = true;
            spawnX = CHECKPOINT_X;
            Fx.Floater(new Vector2(x, 4f), "— Checkpoint —", Pal.Gold, 0.5f);
        }
        if (!BossFight && boss != null && boss.state == Boss.S.Dormant && x > BOSS_TRIGGER_X)
            StartBossFight();
    }

    void StartBossFight()
    {
        BossFight = true;
        boss.Engage();
        rig.arenaLock = true;

        bossWallRect = new Rect(80.6f, 0f, 0.6f, 10f);
        solids.Add(bossWallRect);
        bossWallGo = new GameObject("bossWall");
        bossWallGo.transform.SetParent(worldRoot);
        bossWallGo.layer = LEVEL_LAYER;
        bossWallGo.transform.position = new Vector3(80.9f, 5f, 0f);
        var col = bossWallGo.AddComponent<BoxCollider2D>();
        col.size = new Vector2(0.6f, 10f);
        SpriteBank.NewRect("glow", new Color(Pal.Red.r, Pal.Red.g, Pal.Red.b, 0.3f),
            new Vector2(0.6f, 10f), bossWallGo.transform.position, 35, bossWallGo.transform);
        SpriteBank.NewRect("core", Pal.Red, new Vector2(0.08f, 10f), bossWallGo.transform.position, 36, bossWallGo.transform);
    }

    void RemoveBossWall()
    {
        if (bossWallGo != null) { Destroy(bossWallGo); bossWallGo = null; }
        solids.Remove(bossWallRect);
        rig.arenaLock = false;
    }

    public void OnFoeKilled(Foe f)
    {
        if (player == null || f is Boss) return;
        player.GainQi(1);
        player.GainTalis(15f);
    }

    public void OnBossDefeated()
    {
        RemoveBossWall();
        winAt = Time.realtimeSinceStartup + 1.6f;
    }

    public void OnPlayerDeath() => deadAt = Time.realtimeSinceStartup + 0.9f;

    void Respawn()
    {
        foreach (var o in FindObjectsByType<Projectile>(FindObjectsSortMode.None)) Destroy(o.gameObject);
        foreach (var o in FindObjectsByType<TalismanSeal>(FindObjectsSortMode.None)) Destroy(o.gameObject);
        foreach (var f in Foes) f.Sealed = false;
        if (BossFight)
        {
            RemoveBossWall();
            BossFight = false;
            boss.ResetBoss(BOSS_SPAWN);
        }
        deadAt = -1f;
        player.ResetAt(new Vector2(spawnX, 1.2f));
        state = GameState.Play;
    }

    // ------------------------------------------------------------
    void Update()
    {
        // state machine
        switch (state)
        {
            case GameState.Menu:
                if (Input.GetKeyDown(KeyCode.Return) || Input.GetKeyDown(KeyCode.R) || Input.GetMouseButtonDown(0))
                { BuildWorld(); state = GameState.Play; }
                break;
            case GameState.Play:
                if (Input.GetKeyDown(KeyCode.P) || Input.GetKeyDown(KeyCode.Escape)) state = GameState.Pause;
                break;
            case GameState.Pause:
                if (Input.GetKeyDown(KeyCode.P) || Input.GetKeyDown(KeyCode.Escape) || Input.GetKeyDown(KeyCode.Return))
                    state = GameState.Play;
                break;
            case GameState.Dead:
                if (Input.GetKeyDown(KeyCode.R) || Input.GetKeyDown(KeyCode.Return)) Respawn();
                break;
            case GameState.Win:
                if (Input.GetKeyDown(KeyCode.R) || Input.GetKeyDown(KeyCode.Return))
                { BuildWorld(); state = GameState.Play; }
                break;
        }
        if (Input.GetKeyDown(KeyCode.M)) Sfx.Muted = !Sfx.Muted;

        float now = Time.realtimeSinceStartup;
        if (state == GameState.Play && winAt > 0f && now >= winAt) { winAt = -1f; state = GameState.Win; }
        if (state == GameState.Play && deadAt > 0f && now >= deadAt) { deadAt = -1f; state = GameState.Dead; }

        // musik petikan pentatonik
        if (now >= pluckAt)
        {
            Sfx.Pluck();
            bool intense = BossFight && boss != null && boss.state != Boss.S.Dead;
            pluckAt = now + (intense ? Random.Range(0.35f, 0.75f) : Random.Range(0.9f, 2f));
        }

        // bara api ambient
        if (now >= emberAt && Camera.main != null)
        {
            emberAt = now + 0.25f;
            var c = Camera.main.transform.position;
            Fx.Ember(new Vector2(c.x + Random.Range(-15f, 15f), Random.Range(0.5f, 9f)));
        }
    }

    void LateUpdate()
    {
        if (state == GameState.Pause) { Time.timeScale = 0f; return; }
        float now = Time.realtimeSinceStartup;
        Time.timeScale = now < hitstopUntil ? 0f : (now < slowmoUntil ? 0.35f : 1f);
    }

    // ------------------------------------------------------------
    // UI (IMGUI — tanpa dependensi)
    // ------------------------------------------------------------
    GUIStyle txtStyle;

    void Box(float x, float y, float w, float h, Color c)
    {
        GUI.color = c;
        GUI.DrawTexture(new Rect(x, y, w, h), Texture2D.whiteTexture);
    }

    void Label(float x, float y, float w, string s, int px, Color c, TextAnchor anchor = TextAnchor.UpperLeft, FontStyle fs = FontStyle.Bold)
    {
        txtStyle.fontSize = px;
        txtStyle.normal.textColor = c;
        txtStyle.alignment = anchor;
        txtStyle.fontStyle = fs;
        GUI.color = Color.white;
        GUI.Label(new Rect(x, y, w, px * 1.6f), s, txtStyle);
    }

    void OnGUI()
    {
        if (txtStyle == null) txtStyle = new GUIStyle(GUI.skin.label) { wordWrap = false };
        float s = Screen.height / 540f;
        float W = Screen.width;

        if (state != GameState.Menu && player != null)
        {
            // HP
            Box(18 * s, 18 * s, 224 * s, 18 * s, new Color(0, 0, 0, 0.55f));
            Box(20 * s, 20 * s, 220 * s, 14 * s, new Color32(58, 21, 18, 255));
            Box(20 * s, 20 * s, 220 * s * Mathf.Clamp01(player.hp / (float)player.maxHp), 14 * s, Pal.Red);
            // Qi
            for (int i = 0; i < player.maxQi; i++)
            {
                float cx = 22 * s + i * 26 * s, cy = 44 * s;
                Box(cx, cy, 16 * s, 16 * s, new Color(0, 0, 0, 0.55f));
                if (i < player.qi) Box(cx + 2 * s, cy + 2 * s, 12 * s, 12 * s, Pal.Cyan);
            }
            // Talisman
            Box(18 * s, 66 * s, 154 * s, 10 * s, new Color(0, 0, 0, 0.55f));
            bool full = player.talis >= 100f;
            Box(20 * s, 68 * s, 150 * s * player.talis / 100f, 6 * s, full ? Pal.Gold : Pal.Red);
            Label(180 * s, 62 * s, 300 * s, full ? "符 SIAP — tekan I" : "符 talisman", (int)(11 * s),
                full ? Pal.Gold : new Color(Pal.White.r, Pal.White.g, Pal.White.b, 0.6f));

            Label(W - 210 * s, 14 * s, 200 * s, "P jeda · M bisu", (int)(11 * s),
                new Color(Pal.White.r, Pal.White.g, Pal.White.b, 0.35f), TextAnchor.UpperRight);

            // bar boss
            if (BossFight && boss != null && boss.state != Boss.S.Dead && boss.state != Boss.S.Dormant)
            {
                float bw = 480 * s, bx = (W - bw) / 2f, by = Screen.height - 48 * s;
                Label(bx, by - 22 * s, bw, Boss.NAME, (int)(13 * s), Pal.White, TextAnchor.UpperCenter);
                Box(bx - 2 * s, by - 2 * s, bw + 4 * s, 14 * s, new Color(0, 0, 0, 0.6f));
                Box(bx, by, bw, 10 * s, new Color32(58, 21, 18, 255));
                Box(bx, by, bw * Mathf.Clamp01(boss.hp / (float)boss.maxHp), 10 * s,
                    boss.state == Boss.S.Stagger ? Pal.Cyan : Pal.Red);
            }
        }

        switch (state)
        {
            case GameState.Menu: DrawMenu(s, W); break;
            case GameState.Pause:
                Box(0, 0, W, Screen.height, new Color(0.02f, 0.03f, 0.05f, 0.5f));
                Label(0, 230 * s, W, "JEDA", (int)(34 * s), Pal.White, TextAnchor.UpperCenter);
                Label(0, 280 * s, W, "Tekan P untuk lanjut", (int)(14 * s),
                    new Color(Pal.White.r, Pal.White.g, Pal.White.b, 0.7f), TextAnchor.UpperCenter);
                break;
            case GameState.Dead:
                Box(0, 0, W, Screen.height, new Color(0.05f, 0f, 0f, 0.6f));
                Label(0, 170 * s, W, "倒", (int)(72 * s), Pal.Red, TextAnchor.UpperCenter);
                Label(0, 262 * s, W, "KAU GUGUR", (int)(26 * s), Pal.White, TextAnchor.UpperCenter);
                Label(0, 312 * s, W, "Tekan R untuk bangkit di checkpoint", (int)(16 * s), Pal.Gold, TextAnchor.UpperCenter);
                break;
            case GameState.Win:
                Box(0, 0, W, Screen.height, new Color(0.02f, 0.03f, 0.05f, 0.6f));
                Label(0, 150 * s, W, "勝", (int)(84 * s), Pal.Cyan, TextAnchor.UpperCenter);
                Label(0, 254 * s, W, "PANGLIMA JIAN TELAH TUMBANG", (int)(26 * s), Pal.White, TextAnchor.UpperCenter);
                Label(0, 292 * s, W, "Satu Sol jatuh. Delapan menanti di New Kunlun…", (int)(15 * s),
                    new Color(Pal.White.r, Pal.White.g, Pal.White.b, 0.8f), TextAnchor.UpperCenter);
                Label(0, 340 * s, W, "Tekan R untuk bermain lagi", (int)(16 * s), Pal.Gold, TextAnchor.UpperCenter);
                break;
        }
    }

    void DrawMenu(float s, float W)
    {
        var title = SpriteBank.Load("title");
        if (title != null)
        {
            GUI.color = new Color(1f, 1f, 1f, 0.85f);
            GUI.DrawTexture(new Rect(0, 0, W, Screen.height), title.texture, ScaleMode.ScaleAndCrop);
        }
        Box(0, 0, W, Screen.height, new Color(0.02f, 0.03f, 0.05f, title != null ? 0.45f : 0.55f));
        Label(0, 85 * s, W, "九日", (int)(92 * s), Pal.Red, TextAnchor.UpperCenter);
        Label(0, 196 * s, W, "NINE SOLS", (int)(30 * s), Pal.White, TextAnchor.UpperCenter);
        Label(0, 234 * s, W, "— FAN TRIBUTE · UNITY —", (int)(14 * s), Pal.Cyan, TextAnchor.UpperCenter);
        string[] lines = {
            "A/D gerak · SPACE lompat (2x) · L dash",
            "J serang · K TANGKIS presisi · I talisman 符 · H heal (Qi)",
            "Tangkis sempurna = tanpa damage + Qi. Kilat MERAH: dash!",
        };
        for (int i = 0; i < lines.Length; i++)
            Label(0, (288 + i * 24) * s, W, lines[i], (int)(14 * s),
                new Color(Pal.White.r, Pal.White.g, Pal.White.b, 0.85f), TextAnchor.UpperCenter);
        if (Mathf.Sin(Time.realtimeSinceStartup * 4f) > -0.3f)
            Label(0, 396 * s, W, "Tekan ENTER / klik untuk mulai", (int)(18 * s), Pal.Gold, TextAnchor.UpperCenter);
        Label(0, Screen.height - 36 * s, W, "Proyek penggemar untuk edukasi — Nine Sols © Red Candle Games",
            (int)(11 * s), new Color(Pal.White.r, Pal.White.g, Pal.White.b, 0.4f), TextAnchor.UpperCenter, FontStyle.Normal);
    }
}
