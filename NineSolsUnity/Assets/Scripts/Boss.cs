using UnityEngine;

/// Boss: "Jian, Panglima Perbatasan" — dua fase, kombo tebasan (bisa ditangkis),
/// tusukan merah (unblockable), lompatan + gelombang kejut, rentetan proyektil,
/// dan posture break setelah 4 tangkisan sempurna.
public class Boss : Foe
{
    public const string NAME = "JIAN — PANGLIMA PERBATASAN";

    public enum S { Dormant, Intro, Idle, Walk, Combo, LeapCrouch, LeapAir, Volley, Stagger, Dying, Dead }
    public S state = S.Dormant;
    public int phase = 1;
    public int posture;

    float t;
    Rigidbody2D rb;
    TextMesh warnGlyph;

    // combo
    bool[] comboThrust;      // per langkah: true = tusukan unblockable
    int comboI;
    enum Sub { Windup, Hit, Gap }
    Sub sub;
    float subT;
    bool hitDone;
    bool volleyFired;

    public override bool Dormant => state == S.Dormant;

    public static Boss Spawn(Vector2 pos, Transform parent)
    {
        var go = new GameObject("Boss");
        go.transform.SetParent(parent);
        go.transform.position = pos;
        go.layer = GameManager.ENTITY_LAYER;
        return go.AddComponent<Boss>();
    }

    void Awake()
    {
        hp = maxHp = 340;
        size = new Vector2(1.63f, 3.44f);

        rb = gameObject.AddComponent<Rigidbody2D>();
        rb.freezeRotation = true;
        rb.collisionDetectionMode = CollisionDetectionMode2D.Continuous;
        var col = gameObject.AddComponent<BoxCollider2D>();
        col.size = size;

        BuildVisual("boss", 4.1f, Pal.RedDim);

        // glyph peringatan 危 untuk serangan tak tertangkis
        var g = new GameObject("warn");
        g.transform.SetParent(transform, false);
        g.transform.localPosition = new Vector3(0f, size.y / 2f + 1.1f, 0f);
        warnGlyph = g.AddComponent<TextMesh>();
        warnGlyph.text = "危";
        warnGlyph.color = Pal.Red;
        warnGlyph.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
        warnGlyph.fontSize = 60;
        warnGlyph.characterSize = 0.06f;
        warnGlyph.anchor = TextAnchor.MiddleCenter;
        warnGlyph.fontStyle = FontStyle.Bold;
        var mr = g.GetComponent<MeshRenderer>();
        mr.sharedMaterial = warnGlyph.font.material;
        mr.sortingOrder = 70;
        warnGlyph.gameObject.SetActive(false);
    }

    public void Engage()
    {
        state = S.Intro;
        t = 1.4f;
        GameManager.I.Shake(0.5f);
        Sfx.Play("roar");
        Fx.Floater((Vector2)transform.position + Vector2.up * 3f, NAME, Pal.Red, 0.55f);
    }

    public void ResetBoss(Vector2 pos)
    {
        hp = maxHp;
        state = S.Dormant;
        phase = 1; posture = 0; Sealed = false;
        transform.position = pos;
        rb.position = pos;
        rb.linearVelocity = Vector2.zero;
        rb.simulated = true;
        foreach (var c in GetComponentsInChildren<Collider2D>()) c.enabled = true;
        foreach (var r in GetComponentsInChildren<Renderer>()) r.enabled = true;
        warnGlyph.gameObject.SetActive(false);
    }

    bool Grounded()
    {
        return Physics2D.BoxCast(transform.position, size * 0.95f, 0f, Vector2.down,
            0.1f, 1 << GameManager.LEVEL_LAYER);
    }

    void PickMove()
    {
        var pl = GameManager.I.player;
        float dx = pl.transform.position.x - transform.position.x;
        float adx = Mathf.Abs(dx);
        if (dx != 0) face = dx < 0 ? -1 : 1;
        float r = Random.value;

        if (adx > 9.4f)       state = r < 0.55f ? S.LeapCrouch : S.Volley;
        else if (adx > 5.6f)  state = r < 0.4f ? S.Walk : (r < 0.75f ? S.Volley : S.LeapCrouch);
        else                  state = r < 0.72f ? S.Combo : S.LeapCrouch;

        if (state == S.Combo)
        {
            int n = phase == 2 ? 3 : 2;
            bool endThrust = phase == 2 || Random.value < 0.5f;
            comboThrust = new bool[n + (endThrust ? 1 : 0)];
            if (endThrust) comboThrust[comboThrust.Length - 1] = true;
            comboI = 0; sub = Sub.Windup;
            subT = comboThrust[0] ? 0.55f : 0.42f;
        }
        if (state == S.LeapCrouch) t = 0.35f;
        if (state == S.Volley) { t = 0.45f; volleyFired = false; }
        if (state == S.Walk) t = Random.Range(0.5f, 0.9f);
    }

    void Update()
    {
        if (GameManager.I.state != GameState.Play && state != S.Dying) { UpdateVisualCommon(); return; }
        if (state == S.Dead) return;

        var pl = GameManager.I.player;
        float spd = phase == 2 ? 1.3f : 1f;
        float dx = pl.transform.position.x - transform.position.x;
        if (state != S.Combo) t -= Time.deltaTime;

        // pemicu fase 2
        if (phase == 1 && hp <= maxHp / 2 && state != S.Dying && Alive)
        {
            phase = 2;
            Fx.Ring(transform.position, Pal.Red, 4.4f, 0.5f);
            Fx.Spark(transform.position, Pal.Red, 24, 13f, 0.6f);
            Fx.Floater((Vector2)transform.position + Vector2.up * 3f, "FASE 2 — 怒", Pal.Red, 0.6f);
            GameManager.I.Shake(0.5f);
            Sfx.Play("roar");
        }

        switch (state)
        {
            case S.Dormant:
                face = -1;
                break;
            case S.Intro:
                if (t <= 0f) { state = S.Idle; t = 0.6f; }
                break;
            case S.Idle:
                rb.linearVelocityX = Mathf.Lerp(rb.linearVelocityX, 0f, 8f * Time.deltaTime);
                if (dx != 0) face = dx < 0 ? -1 : 1;
                if (t <= 0f && !pl.Dead) PickMove();
                break;
            case S.Walk:
                if (dx != 0) face = dx < 0 ? -1 : 1;
                rb.linearVelocityX = Mathf.Lerp(rb.linearVelocityX, face * 4.7f * spd, 6f * Time.deltaTime);
                if (t <= 0f || Mathf.Abs(dx) < 5f) { state = S.Idle; t = 0.15f; }
                break;
            case S.Combo:
                UpdateCombo(pl, dx, spd);
                break;
            case S.LeapCrouch:
                rb.linearVelocityX = 0f;
                warnGlyph.gameObject.SetActive(true);
                if (t <= 0f)
                {
                    warnGlyph.gameObject.SetActive(false);
                    state = S.LeapAir;
                    const float T = 0.72f;
                    rb.linearVelocity = new Vector2(
                        Mathf.Clamp(dx / T, -17.5f, 17.5f), 25.6f);
                    if (rb.linearVelocityX != 0) face = rb.linearVelocityX < 0 ? -1 : 1;
                }
                break;
            case S.LeapAir:
                if (rb.linearVelocityY <= 0f && Grounded())
                {
                    state = S.Idle; t = 0.7f / spd;
                    Landing(pl);
                }
                break;
            case S.Volley:
                rb.linearVelocityX = Mathf.Lerp(rb.linearVelocityX, 0f, 10f * Time.deltaTime);
                if (dx != 0) face = dx < 0 ? -1 : 1;
                SetTelegraph(volleyFired ? 0f : Mathf.PingPong(Time.time * 9f, 1f));
                if (t <= 0f && !volleyFired)
                {
                    volleyFired = true;
                    SetTelegraph(0f);
                    FireVolley(pl);
                    t = 0.5f;
                }
                else if (volleyFired && t <= 0f) { state = S.Idle; t = 0.4f / spd; }
                break;
            case S.Stagger:
                rb.linearVelocityX = Mathf.Lerp(rb.linearVelocityX, 0f, 6f * Time.deltaTime);
                if (t <= 0f) { state = S.Idle; t = 0.3f; }
                break;
            case S.Dying:
                rb.linearVelocityX = 0f;
                if (Random.value < 0.3f)
                    Fx.Spark((Vector2)transform.position + Random.insideUnitCircle * 1.4f,
                        Random.value < 0.5f ? Pal.Red : Pal.Gold, 6, 9f, 0.5f);
                if (t <= 0f)
                {
                    state = S.Dead;
                    Fx.Ring(transform.position, Pal.White, 6.5f, 0.6f);
                    Fx.Spark(transform.position, Pal.Gold, 40, 16f, 0.9f);
                    Sfx.Play("explode");
                    foreach (var r in GetComponentsInChildren<Renderer>()) r.enabled = false;
                    rb.simulated = false;
                    GameManager.I.OnBossDefeated();
                }
                break;
        }

        // tetap dalam arena
        if (state != S.Dead && state != S.Dormant)
        {
            var p = transform.position;
            p.x = Mathf.Clamp(p.x, GameManager.ARENA_L + 1.25f, GameManager.LEVEL_W - 2.5f);
            transform.position = p;
        }

        UpdateVisualCommon();
    }

    void UpdateCombo(PlayerController pl, float dx, float spd)
    {
        subT -= Time.deltaTime * spd;
        bool thrust = comboThrust[comboI];

        switch (sub)
        {
            case Sub.Windup:
                rb.linearVelocityX = Mathf.Lerp(rb.linearVelocityX, 0f, 10f * Time.deltaTime);
                if (dx != 0) face = dx < 0 ? -1 : 1;
                if (thrust) warnGlyph.gameObject.SetActive(true);
                else SetTelegraph(Mathf.PingPong(Time.time * 8f, 1f));
                if (subT <= 0f)
                {
                    SetTelegraph(0f);
                    warnGlyph.gameObject.SetActive(false);
                    sub = Sub.Hit; subT = thrust ? 0.22f : 0.1f; hitDone = false;
                    rb.linearVelocityX = face * (thrust ? 24.4f : 6.25f);
                    // ditempel ke 'visual' yang ikut terbalik saat ganti arah hadap
                    Fx.Slash(visual, new Vector2(0.4f, 0.2f),
                        80f, -60f, new Color(1f, 0.82f, 0.75f), 2.8f, 0.14f);
                    Sfx.Play("slash");
                }
                break;
            case Sub.Hit:
            {
                float reach = thrust ? 2.2f : 3f;
                if (!hitDone)
                {
                    Vector2 hb = (Vector2)transform.position + new Vector2(face * reach * 0.7f, -0.2f);
                    var res = pl.TryHitBox(hb, new Vector2(reach + 1.9f, 2.8f),
                        thrust ? 26 : 18, transform.position, thrust, this);
                    if (res != HitResult.Missed) hitDone = true;
                    if (state != S.Combo) return; // posture pecah di tengah kombo
                }
                if (subT <= 0f) { sub = Sub.Gap; subT = 0.26f; rb.linearVelocityX *= 0.2f; }
                break;
            }
            case Sub.Gap:
                rb.linearVelocityX = Mathf.Lerp(rb.linearVelocityX, 0f, 10f * Time.deltaTime);
                if (subT <= 0f)
                {
                    comboI++;
                    if (comboI >= comboThrust.Length)
                    {
                        state = S.Idle; t = Random.Range(0.5f, 0.9f) / spd;
                    }
                    else
                    {
                        sub = Sub.Windup;
                        subT = comboThrust[comboI] ? 0.55f : 0.38f;
                    }
                }
                break;
        }
    }

    void Landing(PlayerController pl)
    {
        Vector2 pos = transform.position;
        GameManager.I.Shake(0.5f);
        Fx.Spark(new Vector2(pos.x, pos.y - size.y / 2f), Pal.Red, 16, 10f, 0.5f);
        Fx.Ring(new Vector2(pos.x, pos.y - size.y / 2f), Pal.Red, 2.8f, 0.3f);
        Sfx.Play("explode", 0.7f);
        pl.TryHitBox(pos, new Vector2(5.3f, 2.5f), 24, pos, true, this);
        float gy = pos.y - size.y / 2f + 0.35f;
        foreach (int d in new[] { -1, 1 })
        {
            Projectile.Spawn(new Vector2(pos.x + d * 1.25f, gy), new Vector2(d * 10.6f, 0f), 12, wave: true);
            if (phase == 2)
                Projectile.Spawn(new Vector2(pos.x + d * 1.25f, gy), new Vector2(d * 16.3f, 0f), 12, wave: true);
        }
    }

    void FireVolley(PlayerController pl)
    {
        int n = phase == 2 ? 5 : 3;
        Vector2 from = (Vector2)transform.position + new Vector2(face * 0.94f, 0.63f);
        Vector2 to = pl.transform.position;
        float baseAng = Mathf.Atan2(to.y - from.y, to.x - from.x);
        for (int i = 0; i < n; i++)
        {
            float a = baseAng + (i - (n - 1) / 2f) * 0.16f;
            Projectile.Spawn(from, new Vector2(Mathf.Cos(a), Mathf.Sin(a)) * 13.4f, 12);
        }
        Sfx.Play("shoot");
    }

    public override void OnDeflected()
    {
        posture++;
        Fx.Floater((Vector2)transform.position + Vector2.up * (size.y / 2f + 0.5f),
            $"posture {posture}/4", Pal.Cyan, 0.35f);
        if (posture >= 4 && state != S.Stagger && state != S.Dying && state != S.Dead)
        {
            state = S.Stagger; t = 1.6f; posture = 0;
            SetTelegraph(0f);
            warnGlyph.gameObject.SetActive(false);
            rb.linearVelocityX = 0f;
            Fx.Ring(transform.position, Pal.Cyan, 3.4f, 0.4f);
            Fx.Floater((Vector2)transform.position + Vector2.up * 3f, "POSTURE PECAH!", Pal.Cyan, 0.55f);
            GameManager.I.Shake(0.4f);
            Sfx.Play("roar");
        }
    }

    public override void Damage(int dmg, float kbx)
    {
        if (!Alive || state == S.Dormant || state == S.Dying || state == S.Dead) return;
        if (state == S.Stagger) dmg = Mathf.RoundToInt(dmg * 1.5f);
        hp -= dmg;
        flash = 0.1f;
        Fx.Spark(transform.position, Pal.White, 6, 7.5f);
        Fx.Floater((Vector2)transform.position + new Vector2(Random.Range(-0.4f, 0.4f), size.y / 2f + 0.2f),
            dmg.ToString(), Pal.White, 0.4f);
        GameManager.I.HitStop(0.03f);
        Sfx.Play("hit");
        if (hp <= 0)
        {
            hp = 0;
            state = S.Dying; t = 1.8f;
            SetTelegraph(0f);
            warnGlyph.gameObject.SetActive(false);
            GameManager.I.SlowMo(0.9f);
            GameManager.I.Shake(0.6f);
            Sfx.Play("explode");
        }
    }
}
