using System.Collections.Generic;
using UnityEngine;

public enum HitResult { Missed, Deflected, Hit }

/// Yi — pemain. Gerak, lompat ganda, dash i-frame, kombo 3-hit,
/// TANGKIS presisi, Talisman (Fu), heal berbasis Qi.
public class PlayerController : MonoBehaviour
{
    const float PARRY_ACTIVE = 0.16f;
    const float PARRY_RECOV = 0.24f;
    const float DASH_TIME = 0.18f;
    const float DASH_CD = 0.5f;

    public int hp = 100, maxHp = 100;
    public int qi = 1, maxQi = 3;
    public float talis;
    public bool Dead { get; private set; }
    public int face = 1;

    public Vector2 size = new Vector2(0.81f, 1.44f);

    Rigidbody2D rb;
    Transform visual;
    SpriteRenderer artSr;
    SpriteRenderer guardSr;
    Sprite artIdle, artRun, artAttack;
    bool hasArt;

    // timer & status
    float parryT, parryCd, dashT, dashCd, lungeT, healT, hurtT, invulnT;
    float coyote, jumpBuf;
    int jumpsLeft = 2;
    bool grounded;
    bool lungeAttached;

    // serangan
    class Swing { public float t; public int idx; public bool queued; public HashSet<Foe> hit = new HashSet<Foe>(); }
    Swing atk;

    public bool ParryActive => parryT > PARRY_RECOV && !Dead;
    public bool Evasive => dashT > 0f || lungeT > 0f || invulnT > 0f;

    public static PlayerController Spawn(Vector2 pos, Transform parent)
    {
        var go = new GameObject("Player");
        go.transform.SetParent(parent);
        go.transform.position = pos;
        go.layer = GameManager.ENTITY_LAYER;
        return go.AddComponent<PlayerController>();
    }

    void Awake()
    {
        rb = gameObject.AddComponent<Rigidbody2D>();
        rb.freezeRotation = true;
        rb.collisionDetectionMode = CollisionDetectionMode2D.Continuous;
        rb.interpolation = RigidbodyInterpolation2D.Interpolate;
        var col = gameObject.AddComponent<BoxCollider2D>();
        col.size = size;

        BuildVisual();
    }

    void BuildVisual()
    {
        visual = new GameObject("visual").transform;
        visual.SetParent(transform, false);

        artIdle = SpriteBank.Load("yi_idle");
        artRun = SpriteBank.Load("yi_run");
        artAttack = SpriteBank.Load("yi_attack");
        hasArt = artIdle != null;

        var go = new GameObject("art");
        go.transform.SetParent(visual, false);
        artSr = go.AddComponent<SpriteRenderer>();
        artSr.sortingOrder = 25;
        if (hasArt)
        {
            SetPose(artIdle);
        }
        else
        {
            artSr.sprite = SpriteBank.Rect(Pal.White);
            go.transform.localScale = new Vector3(size.x * 0.8f, size.y * 0.95f, 1f);
            var scarf = SpriteBank.NewRect("scarf", Pal.Red, new Vector2(0.5f, 0.14f), Vector3.zero, 26, visual);
            scarf.transform.localPosition = new Vector3(-0.45f, 0.35f, 0f);
            var eye = SpriteBank.NewRect("eye", Pal.Cyan, new Vector2(0.22f, 0.07f), Vector3.zero, 26, visual);
            eye.transform.localPosition = new Vector3(0.2f, 0.5f, 0f);
        }

        // busur pelindung saat menangkis
        var guard = new GameObject("guard");
        guard.transform.SetParent(visual, false);
        guard.transform.localPosition = new Vector3(0.5f, 0f, 0f);
        guardSr = guard.AddComponent<SpriteRenderer>();
        guardSr.sprite = SpriteBank.Ring(Pal.Cyan);
        guardSr.sortingOrder = 28;
        guard.transform.localScale = new Vector3(1.7f, 1.7f, 1f);
        guardSr.enabled = false;
    }

    void SetPose(Sprite s)
    {
        if (s == null || artSr.sprite == s) return;
        artSr.sprite = s;
        float sc = 2.1f / s.bounds.size.y;
        artSr.transform.localScale = new Vector3(sc, sc, 1f);
        artSr.transform.localPosition = new Vector3(0f, 2.1f / 2f - size.y / 2f, 0f);
    }

    public void ResetAt(Vector2 pos)
    {
        transform.position = pos;
        rb.position = pos;
        rb.linearVelocity = Vector2.zero;
        rb.gravityScale = 1f;
        rb.simulated = true;
        hp = maxHp;
        qi = Mathf.Max(qi, 1);
        Dead = false;
        atk = null;
        parryT = parryCd = dashT = lungeT = healT = hurtT = 0f;
        invulnT = 1.2f;
        jumpsLeft = 2;
        face = 1;
        foreach (var r in GetComponentsInChildren<Renderer>()) r.enabled = true;
        guardSr.enabled = false;
    }

    public bool OverlapsPoint(Vector2 p, float r)
    {
        Vector2 c = transform.position;
        return Mathf.Abs(p.x - c.x) < size.x / 2f + r && Mathf.Abs(p.y - c.y) < size.y / 2f + r;
    }

    bool OverlapsBox(Vector2 c, Vector2 s)
    {
        Vector2 me = transform.position;
        return Mathf.Abs(c.x - me.x) < (s.x + size.x) / 2f && Mathf.Abs(c.y - me.y) < (s.y + size.y) / 2f;
    }

    public void GainQi(int n)
    {
        if (qi >= maxQi) return;
        qi = Mathf.Min(maxQi, qi + n);
        Fx.Floater((Vector2)transform.position + Vector2.up * 1.3f, "+氣 Qi", Pal.Cyan, 0.4f);
        Sfx.Play("qi");
    }

    public void GainTalis(float n) => talis = Mathf.Clamp(talis + n, 0f, 100f);

    /// Resolusi serangan musuh: cek tumbukan lalu tangkis/kena.
    public HitResult TryHitBox(Vector2 center, Vector2 boxSize, int dmg, Vector2 src, bool unblockable, Foe attacker)
    {
        if (Dead || GameManager.I.state != GameState.Play) return HitResult.Missed;
        if (!OverlapsBox(center, boxSize)) return HitResult.Missed;
        if (Evasive) return HitResult.Missed;

        if (ParryActive && !unblockable)
        {
            // TANGKIS SEMPURNA
            Vector2 cp = (center + (Vector2)transform.position) / 2f;
            Fx.Spark(cp, Pal.Gold, 14, 12f);
            Fx.Ring(cp, Pal.Cyan, 2.2f, 0.25f);
            Fx.Floater(cp + Vector2.up * 0.9f, "TANGKIS!", Pal.Gold, 0.5f);
            GameManager.I.HitStop(0.09f);
            GameManager.I.SlowMo(0.22f);
            GameManager.I.Shake(0.25f);
            GainQi(1);
            GainTalis(34f);
            parryT = PARRY_ACTIVE + PARRY_RECOV; // rantai tangkis
            parryCd = 0f;
            Sfx.Play("parry");
            attacker?.OnDeflected();
            return HitResult.Deflected;
        }

        // KENA
        hp -= dmg;
        hurtT = 0.28f;
        invulnT = 0.9f;
        atk = null; healT = 0f; parryT = 0f;
        guardSr.enabled = false;
        rb.gravityScale = 1f; dashT = lungeT = 0f;
        rb.linearVelocity = new Vector2(Mathf.Sign(transform.position.x - src.x) * 8.1f, 5.6f);
        Fx.Spark(transform.position, Pal.Red, 10, 9.4f);
        Fx.Floater((Vector2)transform.position + Vector2.up * 1.3f, "-" + dmg, Pal.Red, 0.45f);
        GameManager.I.Shake(0.4f);
        GameManager.I.HitStop(0.06f);
        Sfx.Play("hurt");
        if (hp <= 0) Die();
        return HitResult.Hit;
    }

    void Die()
    {
        hp = 0;
        Dead = true;
        Fx.Spark(transform.position, Pal.Red, 26, 13f, 0.7f);
        Fx.Spark(transform.position, Pal.White, 12, 9.4f, 0.5f);
        Fx.Ring(transform.position, Pal.Red, 3.75f, 0.5f);
        GameManager.I.Shake(0.7f);
        GameManager.I.SlowMo(0.6f);
        Sfx.Play("explode");
        foreach (var r in GetComponentsInChildren<Renderer>()) r.enabled = false;
        GameManager.I.OnPlayerDeath();
    }

    bool CheckGrounded()
    {
        return Physics2D.BoxCast(transform.position, new Vector2(size.x * 0.9f, size.y * 0.95f),
            0f, Vector2.down, 0.1f, 1 << GameManager.LEVEL_LAYER);
    }

    static bool KeyHeld(params KeyCode[] ks) { foreach (var k in ks) if (Input.GetKey(k)) return true; return false; }
    static bool KeyDown(params KeyCode[] ks) { foreach (var k in ks) if (Input.GetKeyDown(k)) return true; return false; }

    void Update()
    {
        if (GameManager.I.state != GameState.Play || Dead) return;

        float dt = Time.deltaTime;
        parryCd = Mathf.Max(0f, parryCd - dt);
        dashCd = Mathf.Max(0f, dashCd - dt);
        invulnT = Mathf.Max(0f, invulnT - dt);
        hurtT = Mathf.Max(0f, hurtT - dt);
        coyote = Mathf.Max(0f, coyote - dt);
        jumpBuf = Mathf.Max(0f, jumpBuf - dt);
        if (parryT > 0f) parryT -= dt;

        bool wasGrounded = grounded;
        grounded = CheckGrounded();
        if (wasGrounded && !grounded) coyote = 0.1f;
        if (grounded) jumpsLeft = 2;

        bool inRecov = parryT > 0f && parryT <= PARRY_RECOV;
        bool locked = hurtT > 0f || healT > 0f || inRecov || lungeT > 0f;

        // --- heal channel ---
        if (healT > 0f)
        {
            healT -= dt;
            rb.linearVelocityX = Mathf.Lerp(rb.linearVelocityX, 0f, 12f * dt);
            if (Random.value < 0.4f)
                Fx.Spark((Vector2)transform.position + Random.insideUnitCircle * 0.5f, Pal.Cyan, 1, 2f, 0.5f);
            if (healT <= 0f)
            {
                hp = Mathf.Min(maxHp, hp + 35);
                Fx.Ring(transform.position, Pal.Cyan, 1.7f, 0.35f);
                Fx.Floater((Vector2)transform.position + Vector2.up * 1.4f, "+35", Pal.Cyan, 0.5f);
            }
        }

        // --- dash / lunge talisman ---
        if (dashT > 0f)
        {
            dashT -= dt;
            rb.linearVelocity = new Vector2(face * 22.5f, 0f);
            SpawnGhost();
            if (dashT <= 0f) rb.gravityScale = 1f;
        }
        else if (lungeT > 0f)
        {
            lungeT -= dt;
            rb.linearVelocity = new Vector2(face * 29.7f, 0f);
            SpawnGhost();
            Vector2 hb = (Vector2)transform.position + new Vector2(face * 0.63f, 0f);
            foreach (var f in GameManager.I.Foes)
            {
                if (!f.Alive || f.Dormant || f.Sealed) continue;
                if (f.OverlapsBox(hb, new Vector2(1.9f, 1.6f)))
                {
                    TalismanSeal.Attach(f);
                    lungeAttached = true;
                    lungeT = 0f;
                    rb.linearVelocity = new Vector2(face * 3.75f, 0f);
                    GameManager.I.HitStop(0.08f);
                    Fx.Spark(f.transform.position, Pal.Red, 10, 8f);
                    Fx.Floater((Vector2)f.transform.position + Vector2.up * (f.size.y / 2f + 0.4f),
                        "符 tertempel!", Pal.Red, 0.45f);
                    Sfx.Play("seal");
                    break;
                }
            }
            if (lungeT <= 0f)
            {
                rb.gravityScale = 1f;
                if (!lungeAttached) GainTalis(50f); // meleset: refund separuh
            }
        }
        else if (!locked)
        {
            // --- gerak horizontal ---
            int dir = (KeyHeld(KeyCode.D, KeyCode.RightArrow) ? 1 : 0) - (KeyHeld(KeyCode.A, KeyCode.LeftArrow) ? 1 : 0);
            float spd = 10.6f * (atk != null ? 0.35f : 1f);
            rb.linearVelocityX = Mathf.Lerp(rb.linearVelocityX, dir * spd, (grounded ? 14f : 8f) * dt);
            if (dir != 0 && atk == null) face = dir;

            // --- lompat: buffer + coyote + ganda ---
            if (KeyDown(KeyCode.Space, KeyCode.W, KeyCode.UpArrow)) jumpBuf = 0.12f;
            if (jumpBuf > 0f)
            {
                if (grounded || coyote > 0f)
                {
                    rb.linearVelocityY = 23.75f;
                    jumpBuf = coyote = 0f; jumpsLeft = 1;
                    Sfx.Play("jump");
                }
                else if (jumpsLeft > 0)
                {
                    rb.linearVelocityY = 21.9f;
                    jumpBuf = 0f; jumpsLeft--;
                    Fx.Spark((Vector2)transform.position + Vector2.down * 0.6f, Pal.Cyan, 6, 5f, 0.25f);
                    Sfx.Play("jump");
                }
            }
            if (rb.linearVelocityY > 6.25f && !KeyHeld(KeyCode.Space, KeyCode.W, KeyCode.UpArrow))
                rb.linearVelocityY = 6.25f; // potong lompatan

            // --- dash ---
            if (KeyDown(KeyCode.L, KeyCode.LeftShift, KeyCode.C) && dashCd <= 0f)
            {
                dashT = DASH_TIME; dashCd = DASH_CD;
                if (dir != 0) face = dir;
                rb.gravityScale = 0f;
                atk = null;
                Sfx.Play("dash");
            }

            // --- serang ---
            if (KeyDown(KeyCode.J, KeyCode.Z))
            {
                if (atk == null) StartSwing(0);
                else if (atk.t > 0.13f && atk.idx < 2) atk.queued = true;
            }

            // --- tangkis ---
            if (KeyDown(KeyCode.K, KeyCode.X) && parryCd <= 0f && atk == null)
            {
                parryT = PARRY_ACTIVE + PARRY_RECOV;
                parryCd = 0.5f;
            }

            // --- talisman ---
            if (KeyDown(KeyCode.I, KeyCode.V) && talis >= 100f && atk == null)
            {
                talis = 0f;
                lungeT = 0.17f;
                lungeAttached = false;
                rb.gravityScale = 0f;
                Fx.Spark(transform.position, Pal.Red, 8, 6f, 0.3f);
                Sfx.Play("dash");
            }

            // --- heal ---
            if (KeyDown(KeyCode.H) && grounded && qi > 0 && atk == null && hp < maxHp)
            {
                qi--;
                healT = 0.55f;
                Sfx.Play("heal");
            }
        }

        UpdateSwing(dt);
        UpdateVisual();

        // batas dunia + progres (checkpoint / pemicu boss)
        var p = transform.position;
        p.x = Mathf.Clamp(p.x, 0.6f, GameManager.LEVEL_W - 0.6f);
        transform.position = p;
        GameManager.I.CheckProgress(p.x);
    }

    void StartSwing(int idx)
    {
        atk = new Swing { idx = idx };
        float from = idx % 2 == 0 ? -109f : 69f;
        float to = idx % 2 == 0 ? 69f : -109f;
        Fx.Slash(visual, new Vector2(0.25f, -0.15f), from, to, Pal.White, 1.5f, 0.13f);
        Sfx.Play("slash");
    }

    void UpdateSwing(float dt)
    {
        if (atk == null) return;
        atk.t += dt;
        const float DUR = 0.24f;
        if (atk.t >= 0.07f && atk.t <= 0.15f)
        {
            Vector2 hb = (Vector2)transform.position + new Vector2(face * 1.19f, -0.06f);
            foreach (var f in GameManager.I.Foes)
            {
                if (!f.Alive || f.Dormant || atk.hit.Contains(f)) continue;
                if (f.OverlapsBox(hb, new Vector2(2.5f, 1.88f)))
                {
                    atk.hit.Add(f);
                    int dmg = atk.idx == 2 ? 18 : 12;
                    f.Damage(dmg, face * (atk.idx == 2 ? 6.9f : 3.75f));
                    GainTalis(18f);
                }
            }
        }
        if (atk.t >= DUR)
        {
            if (atk.queued) StartSwing(atk.idx + 1);
            else atk = null;
        }
    }

    void SpawnGhost()
    {
        var go = new GameObject("ghost");
        go.transform.position = artSr.transform.position;
        go.transform.localScale = artSr.transform.lossyScale; // sudah termasuk pembalikan arah
        var sr = go.AddComponent<SpriteRenderer>();
        sr.sprite = artSr.sprite;
        sr.color = new Color(Pal.CyanDim.r, Pal.CyanDim.g, Pal.CyanDim.b, 0.5f);
        sr.sortingOrder = 24;
        go.AddComponent<GhostFx>();
    }

    void UpdateVisual()
    {
        visual.localScale = new Vector3(face, 1f, 1f);
        guardSr.enabled = parryT > 0f;
        if (guardSr.enabled)
        {
            bool active = ParryActive;
            guardSr.color = active ? Pal.Cyan : new Color(Pal.CyanDim.r, Pal.CyanDim.g, Pal.CyanDim.b, 0.5f);
        }
        if (hasArt)
        {
            if (atk != null) SetPose(artAttack != null ? artAttack : artIdle);
            else if (Mathf.Abs(rb.linearVelocityX) > 1.5f) SetPose(artRun != null ? artRun : artIdle);
            else SetPose(artIdle);
        }
        // kedip saat kebal
        bool blinkOff = invulnT > 0f && (int)(Time.time * 18f) % 2 == 0;
        var c = artSr.color; c.a = blinkOff ? 0.45f : 1f; artSr.color = c;
    }
}
