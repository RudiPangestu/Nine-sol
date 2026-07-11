using UnityEditor;

/// Memastikan semua PNG di Resources/Sprites otomatis diimpor sebagai Sprite
/// (aset dari Nano Banana tinggal ditaruh di folder itu, tanpa setelan manual).
public class SpriteImportSettings : AssetPostprocessor
{
    void OnPreprocessTexture()
    {
        if (!assetPath.Replace('\\', '/').Contains("Resources/Sprites")) return;
        var imp = (TextureImporter)assetImporter;
        imp.textureType = TextureImporterType.Sprite;
        imp.spriteImportMode = SpriteImportMode.Single;
        imp.alphaIsTransparency = true;
        imp.mipmapEnabled = false;
        imp.filterMode = UnityEngine.FilterMode.Bilinear;
        imp.maxTextureSize = 2048;
    }
}
