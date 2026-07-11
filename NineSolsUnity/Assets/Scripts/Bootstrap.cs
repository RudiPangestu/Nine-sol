using UnityEngine;

/// Membangun seluruh game dari kode — scene apa pun (bahkan kosong) bisa dipakai.
public static class Bootstrap
{
    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
    static void Init()
    {
        if (Object.FindFirstObjectByType<GameManager>() != null) return;
        Physics2D.gravity = new Vector2(0f, -72f);
        Physics2D.IgnoreLayerCollision(GameManager.ENTITY_LAYER, GameManager.ENTITY_LAYER, true);
        new GameObject("GameManager").AddComponent<GameManager>();
    }
}
