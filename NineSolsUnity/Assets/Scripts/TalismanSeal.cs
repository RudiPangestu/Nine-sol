using UnityEngine;

/// Segel Fu (符) yang tertempel di musuh — meledak setelah 1 detik.
public class TalismanSeal : MonoBehaviour
{
    public Foe target;
    float t;
    Transform glyph;

    public static void Attach(Foe foe)
    {
        foe.Sealed = true;
        var go = new GameObject("seal");
        go.transform.position = foe.transform.position;
        var s = go.AddComponent<TalismanSeal>();
        s.target = foe;
    }

    void Start()
    {
        var sr = gameObject.AddComponent<SpriteRenderer>();
        sr.sprite = SpriteBank.Rect(Pal.Red);
        sr.sortingOrder = 65;
        transform.localScale = new Vector3(0.5f, 0.5f, 1f);

        var g = new GameObject("glyph");
        g.transform.SetParent(transform, false);
        var tm = g.AddComponent<TextMesh>();
        tm.text = "符";
        tm.color = Pal.White;
        tm.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
        tm.fontSize = 48;
        tm.characterSize = 0.035f;
        tm.anchor = TextAnchor.MiddleCenter;
        var mr = g.GetComponent<MeshRenderer>();
        mr.sharedMaterial = tm.font.material;
        mr.sortingOrder = 66;
        glyph = g.transform;
    }

    void Update()
    {
        if (GameManager.I == null || GameManager.I.state != GameState.Play) return;
        t += Time.deltaTime;
        if (target != null && target.Alive)
            transform.position = target.transform.position + Vector3.up * 0.25f;
        transform.rotation = Quaternion.Euler(0, 0, t * 170f);
        if (glyph != null) glyph.rotation = Quaternion.identity;
        float pulse = 1f + Mathf.Sin(t * 22f) * 0.15f * (t * 2f);
        transform.localScale = new Vector3(0.5f * pulse, 0.5f * pulse, 1f);

        if (t >= 1f) Explode();
    }

    void Explode()
    {
        Vector2 pos = transform.position;
        if (target != null) target.Sealed = false;
        Fx.Spark(pos, Pal.Red, 26, 14f, 0.7f);
        Fx.Spark(pos, Pal.Gold, 14, 11f, 0.5f);
        Fx.Ring(pos, Pal.Red, 4f, 0.45f);
        GameManager.I.Shake(0.45f);
        GameManager.I.HitStop(0.07f);
        Sfx.Play("explode");
        foreach (var f in GameManager.I.Foes)
        {
            if (!f.Alive || f.Dormant) continue;
            float d = ((Vector2)f.transform.position - pos).magnitude;
            if (f == target) f.Damage(55, 0f);
            else if (d < 3f) f.Damage(35, Mathf.Sign(f.transform.position.x - pos.x) * 6f);
        }
        Destroy(gameObject);
    }
}
