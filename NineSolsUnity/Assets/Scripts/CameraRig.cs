using UnityEngine;

/// Kamera: mengikuti pemain, terkunci saat boss fight, plus goyangan layar.
public class CameraRig : MonoBehaviour
{
    public const float HALF_W = 15f;
    public const float CENTER_Y = 5.94f;

    public bool arenaLock;
    float shake;
    float x;

    void Start()
    {
        var cam = GetComponent<Camera>();
        cam.orthographic = true;
        cam.orthographicSize = 8.44f;
        cam.backgroundColor = Pal.Bg;
        cam.clearFlags = CameraClearFlags.SolidColor;
        x = HALF_W;
    }

    public void Shake(float amp) => shake = Mathf.Max(shake, amp);

    void LateUpdate()
    {
        var gm = GameManager.I;
        if (gm != null && gm.player != null)
        {
            float lo = HALF_W, hi = GameManager.LEVEL_W - HALF_W;
            if (arenaLock) lo = hi; // arena boss: kamera terkunci
            float target = Mathf.Clamp(gm.player.transform.position.x + gm.player.face * 1.25f, lo, hi);
            x = Mathf.Lerp(x, target, 6f * Time.unscaledDeltaTime);
        }
        shake = Mathf.Max(0f, shake - 1.6f * Time.unscaledDeltaTime);
        Vector2 sh = shake > 0f ? Random.insideUnitCircle * shake : Vector2.zero;
        transform.position = new Vector3(x + sh.x, CENTER_Y + sh.y * 0.6f, -10f);
    }
}

/// Lapisan latar paralaks: mengikuti kamera dengan faktor tertentu.
public class ParallaxLayer : MonoBehaviour
{
    public float factor;
    public Vector2 basePos;

    void LateUpdate()
    {
        var cam = Camera.main;
        if (cam == null) return;
        transform.position = new Vector3(
            basePos.x + cam.transform.position.x * factor,
            basePos.y,
            transform.position.z);
    }
}

/// Bayangan sisa (afterimage) untuk dash.
public class GhostFx : MonoBehaviour
{
    float t;
    SpriteRenderer sr;
    void Start() { sr = GetComponent<SpriteRenderer>(); }
    void Update()
    {
        t += Time.deltaTime;
        if (t >= 0.25f) { Destroy(gameObject); return; }
        var c = sr.color; c.a = 0.5f * (1f - t / 0.25f); sr.color = c;
    }
}
