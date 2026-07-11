using UnityEngine;

/// Grunt — prajurit jarak dekat dengan telegraf ancang-ancang yang bisa ditangkis.
public class Grunt : Foe
{
    enum S { Patrol, Chase, Windup, Strike, Recover, Stagger }
    S state = S.Patrol;
    float t;
    bool struck;
    Rigidbody2D rb;

    public static Grunt Spawn(Vector2 pos, Transform parent)
    {
        var go = new GameObject("Grunt");
        go.transform.SetParent(parent);
        go.transform.position = pos;
        go.layer = GameManager.ENTITY_LAYER;
        var g = go.AddComponent<Grunt>();
        return g;
    }

    void Awake()
    {
        hp = maxHp = 45;
        size = new Vector2(0.94f, 1.56f);
        t = Random.Range(0f, 2f);

        rb = gameObject.AddComponent<Rigidbody2D>();
        rb.freezeRotation = true;
        rb.collisionDetectionMode = CollisionDetectionMode2D.Continuous;
        var col = gameObject.AddComponent<BoxCollider2D>();
        col.size = size;

        BuildVisual("grunt", 1.8f, Pal.Steel);
    }

    void Update()
    {
        if (GameManager.I.state != GameState.Play || !Alive) return;
        var pl = GameManager.I.player;
        float dx = pl.transform.position.x - transform.position.x;
        float adx = Mathf.Abs(dx);
        float ady = Mathf.Abs(pl.transform.position.y - transform.position.y);
        t -= Time.deltaTime;

        switch (state)
        {
            case S.Patrol:
                rb.linearVelocityX = Mathf.Lerp(rb.linearVelocityX, 0f, 10f * Time.deltaTime);
                if (t <= 0f) { face *= -1; t = Random.Range(1.5f, 3f); }
                if (adx < 11.9f && ady < 3.75f && !pl.Dead) state = S.Chase;
                break;
            case S.Chase:
                face = dx < 0 ? -1 : 1;
                rb.linearVelocityX = Mathf.Lerp(rb.linearVelocityX, face * 4.06f, 8f * Time.deltaTime);
                if (pl.Dead) { state = S.Patrol; t = 2f; break; }
                if (adx < 2.25f && ady < 1.7f) { state = S.Windup; t = 0.45f; rb.linearVelocityX = 0f; }
                break;
            case S.Windup:
                rb.linearVelocityX = Mathf.Lerp(rb.linearVelocityX, 0f, 14f * Time.deltaTime);
                if (dx != 0) face = dx < 0 ? -1 : 1;
                SetTelegraph(Mathf.PingPong(Time.time * 8f, 1f)); // kedip putih — momen menangkis
                if (t <= 0f)
                {
                    SetTelegraph(0f);
                    state = S.Strike; t = 0.12f; struck = false;
                    rb.linearVelocityX = face * 5f;
                }
                break;
            case S.Strike:
                if (!struck)
                {
                    struck = true;
                    Vector2 hb = (Vector2)transform.position + new Vector2(face * 1.06f, 0f);
                    pl.TryHitBox(hb, new Vector2(1.94f, 1.44f), 14, transform.position, false, this);
                }
                if (t <= 0f) { state = S.Recover; t = 0.7f; }
                break;
            case S.Recover:
                rb.linearVelocityX = Mathf.Lerp(rb.linearVelocityX, 0f, 10f * Time.deltaTime);
                if (t <= 0f) state = S.Chase;
                break;
            case S.Stagger:
                rb.linearVelocityX = Mathf.Lerp(rb.linearVelocityX, 0f, 6f * Time.deltaTime);
                if (t <= 0f) state = S.Chase;
                break;
        }
        UpdateVisualCommon();
    }

    protected override void OnDamaged(float kbx)
    {
        if (rb != null) rb.linearVelocityX += kbx;
        if (state != S.Strike) { state = S.Stagger; t = Mathf.Max(t, 0.18f); SetTelegraph(0f); }
    }

    public override void OnDeflected()
    {
        state = S.Stagger; t = 1f;
        SetTelegraph(0f);
        rb.linearVelocityX = Mathf.Sign(transform.position.x - GameManager.I.player.transform.position.x) * 5f;
    }
}

/// Drone — melayang menjaga jarak dan menembakkan bolt yang bisa dipantulkan.
public class Drone : Foe
{
    enum S { Hover, Aim, Stagger }
    S state = S.Hover;
    float t, ph, homeY;

    public static Drone Spawn(Vector2 pos, Transform parent)
    {
        var go = new GameObject("Drone");
        go.transform.SetParent(parent);
        go.transform.position = pos;
        go.layer = GameManager.ENTITY_LAYER;
        var d = go.AddComponent<Drone>();
        d.homeY = pos.y;
        return d;
    }

    float vx;

    void Awake()
    {
        hp = maxHp = 26;
        size = new Vector2(0.94f, 0.81f);
        t = Random.Range(0.5f, 2f);
        ph = Random.Range(0f, 6.28f);
        BuildVisual("drone", 1.0f, Pal.Steel);
    }

    void Update()
    {
        if (GameManager.I.state != GameState.Play || !Alive) return;
        var pl = GameManager.I.player;
        float dx = pl.transform.position.x - transform.position.x;
        ph += Time.deltaTime * 2f;
        t -= Time.deltaTime;

        Vector3 pos = transform.position;
        pos.y = Mathf.Lerp(pos.y, homeY + Mathf.Sin(ph) * 0.44f, 3f * Time.deltaTime);

        switch (state)
        {
            case S.Hover:
            {
                float want = Mathf.Abs(dx) < 6.25f ? -Mathf.Sign(dx) * 1.9f
                           : (Mathf.Abs(dx) > 10.3f ? Mathf.Sign(dx) * 1.9f : 0f);
                vx = Mathf.Lerp(vx, want, 4f * Time.deltaTime);
                pos.x += vx * Time.deltaTime;
                if (dx != 0) face = dx < 0 ? -1 : 1;
                if (t <= 0f && Mathf.Abs(dx) < 15f && !pl.Dead) { state = S.Aim; t = 0.4f; }
                break;
            }
            case S.Aim:
                SetTelegraph(Mathf.PingPong(Time.time * 10f, 1f));
                if (t <= 0f)
                {
                    SetTelegraph(0f);
                    Vector2 dir = ((Vector2)pl.transform.position - (Vector2)transform.position).normalized;
                    Projectile.Spawn(transform.position, dir * 11.9f, 10);
                    Sfx.Play("shoot");
                    state = S.Hover; t = Random.Range(1.8f, 2.6f);
                }
                break;
            case S.Stagger:
                if (t <= 0f) { state = S.Hover; t = 1f; }
                break;
        }

        pos.x = Mathf.Clamp(pos.x, 1f, GameManager.LEVEL_W - 1f);
        transform.position = pos;
        UpdateVisualCommon();
    }

    public override void OnDeflected()
    {
        state = S.Stagger; t = 1f;
        SetTelegraph(0f);
    }
}
