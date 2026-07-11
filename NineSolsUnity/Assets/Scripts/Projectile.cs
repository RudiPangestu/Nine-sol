using UnityEngine;

/// Proyektil musuh — bisa DITANGKIS untuk dipantulkan balik ke musuh terdekat.
public class Projectile : MonoBehaviour
{
    public Vector2 vel;
    public bool friendly;
    public bool wave;          // gelombang kejut boss: menyusur tanah, tidak kena dinding
    public int dmg = 10;
    public float life = 3.5f;
    public float radius = 0.2f;

    SpriteRenderer sr;

    public static Projectile Spawn(Vector2 pos, Vector2 vel, int dmg, bool wave = false)
    {
        var go = new GameObject(wave ? "shockwave" : "bolt");
        go.transform.position = pos;
        var p = go.AddComponent<Projectile>();
        p.vel = vel; p.dmg = dmg; p.wave = wave;
        if (wave) { p.radius = 0.3f; p.life = 2.2f; }
        return p;
    }

    void Start()
    {
        sr = gameObject.AddComponent<SpriteRenderer>();
        sr.sortingOrder = 40;
        Refresh();
    }

    void Refresh()
    {
        if (wave)
        {
            sr.sprite = SpriteBank.Rect(Pal.Red);
            transform.localScale = new Vector3(0.6f, 0.7f, 1f);
        }
        else
        {
            sr.sprite = SpriteBank.Circle(friendly ? Pal.Cyan : Pal.Red);
            transform.localScale = Vector3.one * radius * 2.2f;
        }
    }

    void Update()
    {
        if (GameManager.I == null || GameManager.I.state != GameState.Play) return;
        life -= Time.deltaTime;
        transform.position += (Vector3)(vel * Time.deltaTime);
        Vector2 pos = transform.position;

        if (life <= 0f) { Destroy(gameObject); return; }

        if (!wave && GameManager.I.PointInSolid(pos))
        {
            Fx.Spark(pos, Pal.Steel, 5, 5f, 0.2f);
            Destroy(gameObject);
            return;
        }

        if (friendly)
        {
            foreach (var f in GameManager.I.Foes)
            {
                if (!f.Alive || f.Dormant) continue;
                if (f.OverlapsPoint(pos, radius))
                {
                    f.Damage(30, Mathf.Sign(vel.x) * 4f);
                    Destroy(gameObject);
                    return;
                }
            }
        }
        else
        {
            var pl = GameManager.I.player;
            if (pl == null || pl.Dead) return;
            if (!pl.OverlapsPoint(pos, radius)) return;

            if (pl.ParryActive && !pl.Evasive)
            {
                // PANTULKAN ke musuh terdekat
                Foe tgt = null; float best = float.MaxValue;
                foreach (var f in GameManager.I.Foes)
                {
                    if (!f.Alive || f.Dormant) continue;
                    float d = ((Vector2)f.transform.position - pos).sqrMagnitude;
                    if (d < best) { best = d; tgt = f; }
                }
                const float spd = 19.4f;
                vel = tgt != null
                    ? ((Vector2)tgt.transform.position - pos).normalized * spd
                    : -vel.normalized * spd;
                friendly = true; wave = false; life = 3f;
                Refresh();
                Fx.Spark(pos, Pal.Gold, 10, 9f);
                Fx.Floater(pos + Vector2.up * 0.6f, "PANTUL!", Pal.Gold, 0.45f);
                pl.GainTalis(20);
                GameManager.I.HitStop(0.05f);
                Sfx.Play("parry");
            }
            else
            {
                var res = pl.TryHitBox(pos, Vector2.one * radius * 2f, dmg, pos - vel.normalized, false, null);
                if (res == HitResult.Hit) Destroy(gameObject);
            }
        }
    }
}
