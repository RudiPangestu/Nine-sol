using UnityEngine;

/// Kelas dasar semua musuh (grunt, drone, boss).
public abstract class Foe : MonoBehaviour
{
    public int hp, maxHp;
    public Vector2 size = new Vector2(1f, 1.5f);
    public bool Sealed;
    public int face = -1;

    public bool Alive => hp > 0;
    public virtual bool Dormant => false;

    protected Transform visual;
    protected SpriteRenderer artSr;      // sprite Nano Banana bila ada
    protected SpriteRenderer telegraphSr; // kedip telegraf serangan
    protected float flash;
    Transform hpFill;

    public bool OverlapsPoint(Vector2 p, float r)
    {
        Vector2 c = transform.position;
        return Mathf.Abs(p.x - c.x) < size.x / 2f + r && Mathf.Abs(p.y - c.y) < size.y / 2f + r;
    }

    public bool OverlapsBox(Vector2 c, Vector2 s)
    {
        Vector2 me = transform.position;
        return Mathf.Abs(c.x - me.x) < (s.x + size.x) / 2f && Mathf.Abs(c.y - me.y) < (s.y + size.y) / 2f;
    }

    /// Bangun visual: pakai sprite aset bila tersedia, kalau tidak fallback bentuk sederhana.
    protected void BuildVisual(string artName, float targetHeight, Color fallbackColor)
    {
        visual = new GameObject("visual").transform;
        visual.SetParent(transform, false);

        var art = SpriteBank.Load(artName);
        var go = new GameObject("art");
        go.transform.SetParent(visual, false);
        artSr = go.AddComponent<SpriteRenderer>();
        artSr.sortingOrder = 20;
        if (art != null)
        {
            artSr.sprite = art;
            float s = targetHeight / art.bounds.size.y;
            go.transform.localScale = new Vector3(s, s, 1f);
            go.transform.localPosition = new Vector3(0f, targetHeight / 2f - size.y / 2f, 0f);
        }
        else
        {
            artSr.sprite = SpriteBank.Rect(fallbackColor);
            go.transform.localScale = new Vector3(size.x * 0.85f, size.y * 0.95f, 1f);
            // mata merah sebagai aksen fallback
            var eye = SpriteBank.NewRect("eye", Pal.Red, new Vector2(0.28f, 0.09f),
                Vector3.zero, 21, visual);
            eye.transform.localPosition = new Vector3(size.x * 0.22f, size.y * 0.28f, 0f);
        }

        // lapisan telegraf (kedip putih saat ancang-ancang)
        var tg = new GameObject("telegraph");
        tg.transform.SetParent(visual, false);
        telegraphSr = tg.AddComponent<SpriteRenderer>();
        telegraphSr.sprite = SpriteBank.Rect(Color.white);
        telegraphSr.sortingOrder = 22;
        tg.transform.localScale = new Vector3(size.x * 1.05f, size.y * 1.05f, 1f);
        SetTelegraph(0f);

        // bar HP mini
        var bg = SpriteBank.NewRect("hpbg", new Color(0, 0, 0, 0.7f), new Vector2(1.1f, 0.12f), Vector3.zero, 30, transform);
        bg.transform.localPosition = new Vector3(0f, size.y / 2f + 0.35f, 0f);
        var fill = SpriteBank.NewRect("hpfill", Pal.Red, new Vector2(1.06f, 0.08f), Vector3.zero, 31, bg.transform);
        fill.transform.localPosition = Vector3.zero;
        bg.gameObject.SetActive(false);
        hpFill = bg.transform; // induk bar; anak "hpfill" diskalakan sesuai HP
    }

    protected void SetTelegraph(float alpha)
    {
        if (telegraphSr != null)
            telegraphSr.color = new Color(1f, 1f, 1f, alpha * 0.75f);
    }

    protected void UpdateVisualCommon()
    {
        if (visual != null)
            visual.localScale = new Vector3(face, 1f, 1f);
        if (flash > 0f)
        {
            flash -= Time.deltaTime;
            SetTelegraph(Mathf.Clamp01(flash * 8f));
        }
        if (hpFill != null)
        {
            bool show = Alive && hp < maxHp;
            hpFill.gameObject.SetActive(show);
            if (show)
            {
                var f = hpFill.Find("hpfill");
                if (f != null)
                    f.localScale = new Vector3(1.06f * Mathf.Clamp01(hp / (float)maxHp), 0.08f, 1f);
            }
        }
    }

    public virtual void Damage(int dmg, float kbx)
    {
        if (!Alive || Dormant) return;
        hp -= dmg;
        flash = 0.1f;
        Fx.Spark(transform.position, Pal.White, 6, 7.5f);
        Fx.Floater((Vector2)transform.position + new Vector2(Random.Range(-0.3f, 0.3f), size.y / 2f + 0.2f),
            dmg.ToString(), Pal.White, 0.4f);
        GameManager.I.HitStop(0.03f);
        Sfx.Play("hit");
        OnDamaged(kbx);
        if (hp <= 0) Die();
    }

    protected virtual void OnDamaged(float kbx) { }

    /// Dipanggil saat serangan musuh ini DITANGKIS pemain.
    public abstract void OnDeflected();

    protected virtual void Die()
    {
        hp = 0;
        Fx.Spark(transform.position, Pal.Red, 18, 12f, 0.6f);
        Fx.Spark(transform.position, Pal.Cyan, 8, 8f, 0.4f);
        Fx.Ring(transform.position, Pal.Red, 2.2f, 0.35f);
        GameManager.I.Shake(0.2f);
        Sfx.Play("kill");
        GameManager.I.OnFoeKilled(this);
        foreach (var c in GetComponentsInChildren<Collider2D>()) c.enabled = false;
        var rb = GetComponent<Rigidbody2D>();
        if (rb != null) rb.simulated = false;
        foreach (var r in GetComponentsInChildren<Renderer>()) r.enabled = false;
    }
}
