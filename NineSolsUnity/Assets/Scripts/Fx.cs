using UnityEngine;

/// Efek visual ringan: percikan, cincin kejut, bara, teks melayang, sabetan pedang.
public static class Fx
{
    // ---------- percikan ----------
    public static void Spark(Vector2 pos, Color c, int n = 8, float speed = 8f, float life = 0.35f)
    {
        for (int i = 0; i < n; i++)
        {
            float a = Random.Range(0f, Mathf.PI * 2f);
            float s = Random.Range(speed * 0.3f, speed);
            Particle.Spawn(pos, new Vector2(Mathf.Cos(a) * s, Mathf.Sin(a) * s), c,
                new Vector2(0.14f, 0.05f), Random.Range(life * 0.5f, life), gravity: 22f, alignVel: true);
        }
    }

    public static void Ring(Vector2 pos, Color c, float maxR = 2f, float life = 0.3f)
    {
        var go = new GameObject("ring");
        go.transform.position = pos;
        var sr = go.AddComponent<SpriteRenderer>();
        sr.sprite = SpriteBank.Ring(c);
        sr.sortingOrder = 60;
        var r = go.AddComponent<RingFx>();
        r.maxR = maxR; r.life = life;
    }

    public static void Ember(Vector2 pos)
    {
        Particle.Spawn(pos, new Vector2(Random.Range(-0.4f, 0.4f), Random.Range(0.6f, 1.4f)),
            Pal.Red, new Vector2(0.07f, 0.07f), Random.Range(2f, 4f), gravity: 0f);
    }

    public static void Floater(Vector2 pos, string txt, Color c, float size = 0.5f)
    {
        var go = new GameObject("floater");
        go.transform.position = new Vector3(pos.x, pos.y, -1f);
        var tm = go.AddComponent<TextMesh>();
        tm.text = txt;
        tm.color = c;
        tm.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
        tm.fontSize = 48;
        tm.characterSize = size * 0.06f;
        tm.anchor = TextAnchor.MiddleCenter;
        tm.fontStyle = FontStyle.Bold;
        var mr = go.GetComponent<MeshRenderer>();
        mr.sharedMaterial = tm.font.material;
        mr.sortingOrder = 90;
        go.AddComponent<FloaterFx>();
    }

    /// Busur sabetan pedang: bilah tipis yang menyapu lalu memudar.
    public static void Slash(Transform parent, Vector2 offset, float fromDeg, float toDeg, Color c, float radius = 1.4f, float dur = 0.12f)
    {
        var go = new GameObject("slash");
        go.transform.SetParent(parent, false);
        go.transform.localPosition = offset;
        var s = go.AddComponent<SlashFx>();
        s.fromDeg = fromDeg; s.toDeg = toDeg; s.radius = radius; s.dur = dur; s.color = c;
    }
}

public class Particle : MonoBehaviour
{
    Vector2 vel;
    float life, maxLife, gravity;
    bool alignVel;
    SpriteRenderer sr;

    public static void Spawn(Vector2 pos, Vector2 vel, Color c, Vector2 size, float life, float gravity, bool alignVel = false)
    {
        var go = new GameObject("p");
        go.transform.position = pos;
        go.transform.localScale = new Vector3(size.x, size.y, 1f);
        var sr = go.AddComponent<SpriteRenderer>();
        sr.sprite = SpriteBank.Rect(c);
        sr.sortingOrder = 55;
        var p = go.AddComponent<Particle>();
        p.vel = vel; p.life = p.maxLife = life; p.gravity = gravity; p.alignVel = alignVel; p.sr = sr;
    }

    void Update()
    {
        life -= Time.deltaTime;
        if (life <= 0f) { Destroy(gameObject); return; }
        vel.y -= gravity * Time.deltaTime;
        transform.position += (Vector3)(vel * Time.deltaTime);
        if (alignVel && vel.sqrMagnitude > 0.01f)
            transform.rotation = Quaternion.Euler(0, 0, Mathf.Atan2(vel.y, vel.x) * Mathf.Rad2Deg);
        var c = sr.color; c.a = Mathf.Clamp01(life / maxLife); sr.color = c;
    }
}

public class RingFx : MonoBehaviour
{
    public float maxR = 2f, life = 0.3f;
    float t;
    SpriteRenderer sr;
    void Start() { sr = GetComponent<SpriteRenderer>(); }
    void Update()
    {
        t += Time.deltaTime;
        float k = t / life;
        if (k >= 1f) { Destroy(gameObject); return; }
        float d = maxR * 2f * k;
        transform.localScale = new Vector3(d, d, 1f);
        var c = sr.color; c.a = 1f - k; sr.color = c;
    }
}

public class FloaterFx : MonoBehaviour
{
    float t;
    TextMesh tm;
    void Start() { tm = GetComponent<TextMesh>(); }
    void Update()
    {
        t += Time.deltaTime;
        if (t >= 0.9f) { Destroy(gameObject); return; }
        transform.position += Vector3.up * 1.1f * Time.deltaTime;
        var c = tm.color; c.a = Mathf.Clamp01((0.9f - t) / 0.4f); tm.color = c;
    }
}

public class SlashFx : MonoBehaviour
{
    public float fromDeg, toDeg, radius = 1.4f, dur = 0.12f;
    public Color color = Pal.White;
    float t;
    Transform blade;
    SpriteRenderer sr;

    void Start()
    {
        var go = new GameObject("blade");
        go.transform.SetParent(transform, false);
        sr = go.AddComponent<SpriteRenderer>();
        sr.sprite = SpriteBank.Rect(color);
        sr.sortingOrder = 45;
        go.transform.localScale = new Vector3(radius, 0.12f, 1f);
        go.transform.localPosition = Vector3.zero;
        blade = go.transform;
        Apply(0f);
    }

    void Apply(float k)
    {
        float ang = Mathf.Lerp(fromDeg, toDeg, Mathf.Min(1f, k * 1.8f));
        transform.localRotation = Quaternion.Euler(0, 0, ang);
        blade.localPosition = new Vector3(radius / 2f, 0, 0);
        var c = sr.color; c.a = 0.85f * (1f - k); sr.color = c;
    }

    void Update()
    {
        t += Time.deltaTime;
        float k = t / dur;
        if (k >= 1f) { Destroy(gameObject); return; }
        Apply(k);
    }
}
